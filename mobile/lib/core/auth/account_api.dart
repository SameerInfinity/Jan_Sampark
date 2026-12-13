import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_client.dart';
import '../api/providers.dart';
import '../utils/json.dart';
import 'app_user.dart';

/// Result of `POST /auth/otp/request`.
class OtpRequestResult {
  const OtpRequestResult({
    required this.phoneDisplay,
    required this.expiresInSeconds,
    required this.resendAfterSeconds,
    required this.devCode,
  });

  factory OtpRequestResult.fromJson(Json json) => OtpRequestResult(
        phoneDisplay: str(json['phone']),
        expiresInSeconds: intOf(json['expiresInSeconds'], 300),
        resendAfterSeconds: intOf(json['resendAfterSeconds'], 60),
        devCode: strOrNull(json['devCode']),
      );

  /// e.g. "+91 98765 43210".
  final String phoneDisplay;
  final int expiresInSeconds;
  final int resendAfterSeconds;

  /// Present only on development and demo servers.
  final String? devCode;
}

/// `/auth` endpoints used by the app.
class AuthApi {
  AuthApi(this._api);

  final ApiClient _api;

  Future<OtpRequestResult> requestOtp(String phone) async {
    final json = await _api.post('/auth/otp/request', data: <String, dynamic>{'phone': phone}, auth: false);
    return OtpRequestResult.fromJson(asJson(json));
  }

  /// Returns either `{status: REGISTRATION_REQUIRED, registrationToken}` or
  /// `{status: AUTHENTICATED, accessToken, refreshToken, refreshTokenExpiresAt, user}`.
  Future<Json> verifyOtp(String phone, String code) async {
    final json = await _api.post(
      '/auth/otp/verify',
      data: <String, dynamic>{'phone': phone, 'code': code},
      auth: false,
    );
    return asJson(json);
  }

  Future<Json> register(Json payload) async {
    return asJson(await _api.post('/auth/register', data: payload, auth: false));
  }

  /// `GET /me` rather than `GET /auth/me`: both return the same serializer,
  /// but only `/me` localizes names by `?lang=` (the language on screen);
  /// `/auth/me` uses the language stored on the account.
  Future<AppUser> me() async => AppUser.fromJson(asJson(await _api.get('/me')));

  Future<void> logout(String refreshToken) async {
    await _api.post('/auth/logout', data: <String, dynamic>{'refreshToken': refreshToken}, auth: false);
  }
}

/// `/me` endpoints: the signed-in user's own account.
class MeApi {
  MeApi(this._api);

  final ApiClient _api;

  Future<AppUser> update(Json patch) async => AppUser.fromJson(asJson(await _api.patch('/me', data: patch)));

  Future<MeSummary> summary() async => MeSummary.fromJson(asJson(await _api.get('/me/summary')));

  /// Creates or replaces the student profile. A citizen becomes a student.
  Future<AppUser> saveStudentProfile(Json body) async =>
      AppUser.fromJson(asJson(await _api.put('/me/student-profile', data: body)));

  Future<AppUser> setResume(String? fileId) async => AppUser.fromJson(
        asJson(await _api.put('/me/student-profile/resume', data: <String, dynamic>{'fileId': fileId})),
      );

  /// Everything the platform holds about the user (DPDP right to access).
  Future<Json> export() async => asJson(await _api.get('/me/export'));

  Future<void> deleteAccount() async {
    await _api.delete('/me', data: <String, dynamic>{'confirm': 'DELETE'});
  }

  Future<void> registerDevice(String token, String platform) async {
    await _api.post('/me/device-tokens', data: <String, dynamic>{'token': token, 'platform': platform});
  }

  Future<void> unregisterDevice(String token) async {
    await _api.delete('/me/device-tokens', data: <String, dynamic>{'token': token});
  }
}

final authApiProvider = Provider<AuthApi>((ref) => AuthApi(ref.watch(apiClientProvider)));

final meApiProvider = Provider<MeApi>((ref) => MeApi(ref.watch(apiClientProvider)));
