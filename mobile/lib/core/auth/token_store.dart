import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Session tokens and the cached user, in the platform keystore.
///
/// Tokens are also held in memory after the first read so the HTTP
/// interceptor does not touch the keystore on every request.
class TokenStore {
  TokenStore([FlutterSecureStorage? storage])
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
            );

  static const String _kAccess = 'auth.access';
  static const String _kRefresh = 'auth.refresh';
  static const String _kUser = 'auth.user';

  final FlutterSecureStorage _storage;

  String? _access;
  String? _refresh;
  bool _loaded = false;

  Future<void> _load() async {
    if (_loaded) return;
    try {
      _access = await _storage.read(key: _kAccess);
      _refresh = await _storage.read(key: _kRefresh);
    } catch (e) {
      // A keystore that cannot be decrypted (e.g. after a restore) is reset.
      debugPrint('Secure storage unreadable, clearing session: $e');
      await _safeDeleteAll();
      _access = null;
      _refresh = null;
    }
    _loaded = true;
  }

  Future<String?> accessToken() async {
    await _load();
    return _access;
  }

  Future<String?> refreshToken() async {
    await _load();
    return _refresh;
  }

  Future<void> save({required String access, required String refresh}) async {
    _access = access;
    _refresh = refresh;
    _loaded = true;
    await _storage.write(key: _kAccess, value: access);
    await _storage.write(key: _kRefresh, value: refresh);
  }

  Future<String?> userJson() async {
    try {
      return await _storage.read(key: _kUser);
    } catch (_) {
      return null;
    }
  }

  Future<void> saveUserJson(String json) async {
    try {
      await _storage.write(key: _kUser, value: json);
    } catch (e) {
      debugPrint('Could not cache user: $e');
    }
  }

  Future<void> clear() async {
    _access = null;
    _refresh = null;
    _loaded = true;
    await _safeDeleteAll();
  }

  Future<void> _safeDeleteAll() async {
    for (final key in <String>[_kAccess, _kRefresh, _kUser]) {
      try {
        await _storage.delete(key: key);
      } catch (_) {
        // Nothing more to do; the next sign-in overwrites the values.
      }
    }
  }
}
