import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_exception.dart';
import '../api/providers.dart';
import '../l10n/locale_controller.dart';
import '../push/push_service.dart';
import '../utils/json.dart';
import 'account_api.dart';
import 'app_user.dart';

enum AuthStatus { unknown, signedOut, signedIn }

class AuthState {
  const AuthState._(this.status, this.user);

  const AuthState.unknown() : this._(AuthStatus.unknown, null);

  const AuthState.signedOut() : this._(AuthStatus.signedOut, null);

  const AuthState.signedIn(AppUser user) : this._(AuthStatus.signedIn, user);

  final AuthStatus status;
  final AppUser? user;

  bool get isSignedIn => status == AuthStatus.signedIn;
}

/// What happened after a correct OTP.
class VerifyOutcome {
  const VerifyOutcome.signedIn() : registrationToken = null;

  const VerifyOutcome.registrationRequired(String token) : registrationToken = token;

  /// Set when the number has no account yet.
  final String? registrationToken;

  bool get needsRegistration => registrationToken != null;
}

/// Owns the session: restore on launch, OTP sign-in, registration, refresh of
/// the user record, sign-out and session expiry.
class AuthController extends Notifier<AuthState> {
  @override
  AuthState build() {
    Future<void>.microtask(_restore);
    return const AuthState.unknown();
  }

  AuthApi get _authApi => ref.read(authApiProvider);

  Future<void> _restore() async {
    // Long enough for the splash to read as a screen, not a flicker.
    final minimum = Future<void>.delayed(const Duration(milliseconds: 700));
    final tokens = ref.read(tokenStoreProvider);
    AppUser? user;
    var fromCache = false;
    try {
      final refresh = await tokens.refreshToken();
      if (refresh != null) {
        final cached = await tokens.userJson();
        if (cached != null) {
          // Open straight into the app with the cached profile, then refresh it.
          user = AppUser.fromJson(asJson(jsonDecode(cached)));
          fromCache = true;
        } else {
          user = await _authApi.me();
        }
      }
    } on ApiException catch (e) {
      if (e.status == 401) await tokens.clear();
    } catch (e) {
      debugPrint('Session restore failed: $e');
    }
    await minimum;
    // The session may have expired while restoring.
    if (state.status != AuthStatus.unknown) return;
    if (user == null) {
      state = const AuthState.signedOut();
      return;
    }
    _setSignedIn(user, persist: !fromCache);
    if (fromCache) unawaited(refreshUser());
  }

  void _setSignedIn(AppUser user, {bool persist = true}) {
    state = AuthState.signedIn(user);
    if (persist) unawaited(ref.read(tokenStoreProvider).saveUserJson(jsonEncode(user.raw)));
    unawaited(ref.read(pushServiceProvider).register(user));
  }

  /// Replaces the user after a profile change made elsewhere.
  void setUser(AppUser user) => _setSignedIn(user);

  Future<OtpRequestResult> requestOtp(String phone) => _authApi.requestOtp(phone);

  Future<VerifyOutcome> verifyOtp(String phone, String code) async {
    final json = await _authApi.verifyOtp(phone, code);
    if (str(json['status']) == 'REGISTRATION_REQUIRED') {
      return VerifyOutcome.registrationRequired(str(json['registrationToken']));
    }
    await _acceptSession(json);
    await _syncLanguage();
    return const VerifyOutcome.signedIn();
  }

  /// `POST /auth/register`; signs the new user in.
  Future<void> register(Json payload) async {
    final json = await _authApi.register(payload);
    await _acceptSession(json);
  }

  Future<void> _acceptSession(Json json) async {
    final access = strOrNull(json['accessToken']);
    final refresh = strOrNull(json['refreshToken']);
    if (access == null || refresh == null) {
      throw ApiException(code: 'BAD_RESPONSE', message: 'The server did not return a session');
    }
    await ref.read(tokenStoreProvider).save(access: access, refresh: refresh);
    _setSignedIn(AppUser.fromJson(asJson(json['user'])));
  }

  /// The language picked on this device is the user's latest choice, so the
  /// account follows it. It decides the language of notifications.
  Future<void> _syncLanguage() async {
    final user = state.user;
    final lang = ref.read(localeControllerProvider);
    if (user == null || user.language == lang.serverCode) return;
    try {
      _setSignedIn(await ref.read(meApiProvider).update(<String, dynamic>{'language': lang.serverCode}));
    } catch (e) {
      debugPrint('Language sync failed: $e');
    }
  }

  Future<void> refreshUser() async {
    try {
      final user = await _authApi.me();
      if (state.isSignedIn) _setSignedIn(user);
    } catch (e) {
      // A 401 is handled by the API client; anything else keeps the cache.
      debugPrint('Could not refresh the profile: $e');
    }
  }

  Future<void> signOut() async {
    final tokens = ref.read(tokenStoreProvider);
    final refresh = await tokens.refreshToken();
    try {
      // Needs the session, so before the tokens are cleared.
      await ref.read(pushServiceProvider).unregister();
    } catch (e) {
      debugPrint('Push unregister failed: $e');
    }
    if (refresh != null) {
      try {
        await _authApi.logout(refresh);
      } catch (_) {
        // Signing out locally is what matters; the server token expires anyway.
      }
    }
    await tokens.clear();
    state = const AuthState.signedOut();
  }

  /// After `DELETE /me` the server has already revoked every session.
  Future<void> accountDeleted() async {
    await ref.read(pushServiceProvider).forget();
    await ref.read(tokenStoreProvider).clear();
    state = const AuthState.signedOut();
  }

  /// Called by the API client when the refresh token is rejected.
  void handleSessionExpired() {
    unawaited(ref.read(pushServiceProvider).forget());
    if (state.status != AuthStatus.signedOut) state = const AuthState.signedOut();
  }
}

final authControllerProvider = NotifierProvider<AuthController, AuthState>(AuthController.new);

/// The signed-in user, or null.
final currentUserProvider = Provider<AppUser?>((ref) => ref.watch(authControllerProvider).user);
