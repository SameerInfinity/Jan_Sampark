import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../auth/token_store.dart';
import '../config.dart';
import '../utils/json.dart';
import 'api_exception.dart';

/// Upload progress from 0 to 1.
typedef UploadProgress = void Function(double fraction);

/// A file stored by `POST /files`.
class UploadedFile {
  const UploadedFile({
    required this.id,
    required this.originalName,
    required this.mimeType,
    required this.sizeBytes,
  });

  factory UploadedFile.fromJson(Json json) => UploadedFile(
        id: str(json['id']),
        originalName: str(json['originalName']),
        mimeType: str(json['mimeType']),
        sizeBytes: intOf(json['sizeBytes']),
      );

  final String id;
  final String originalName;
  final String mimeType;
  final int sizeBytes;
}

/// HTTP client for the Jan Sampark API.
///
/// * Adds the bearer token, `Accept-Language` and `?lang=` to every request.
///   `?lang=` takes priority on the server, so localized names always follow
///   the language on screen.
/// * Refreshes an expired access token once, for all waiting requests
///   together. The server rotates refresh tokens and revokes the whole family
///   when an old one is presented again, so two parallel refreshes would sign
///   the user out; the single in-flight future prevents that.
class ApiClient {
  ApiClient({
    required TokenStore tokens,
    required String Function() language,
    required void Function() onSessionExpired,
  })  : _tokens = tokens,
        _language = language,
        _onSessionExpired = onSessionExpired {
    _dio = Dio(_baseOptions());
    _bare = Dio(_baseOptions());
    _dio.interceptors.add(_AuthInterceptor(this));
  }

  final TokenStore _tokens;
  final String Function() _language;
  final void Function() _onSessionExpired;

  late final Dio _dio;

  /// No interceptors: used only for the refresh call itself.
  late final Dio _bare;

  Future<String?>? _refreshing;

  static BaseOptions _baseOptions() => BaseOptions(
        baseUrl: apiBase,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 30),
        headers: <String, dynamic>{'Accept': 'application/json'},
      );

  Options _options(bool auth) => Options(extra: <String, dynamic>{'auth': auth});

  Future<dynamic> get(String path, {Map<String, dynamic>? query, bool auth = true}) =>
      _send(() => _dio.get<dynamic>(path, queryParameters: query, options: _options(auth)));

  Future<dynamic> post(String path, {Object? data, bool auth = true}) =>
      _send(() => _dio.post<dynamic>(path, data: data, options: _options(auth)));

  Future<dynamic> put(String path, {Object? data}) =>
      _send(() => _dio.put<dynamic>(path, data: data, options: _options(true)));

  Future<dynamic> patch(String path, {Object? data}) =>
      _send(() => _dio.patch<dynamic>(path, data: data, options: _options(true)));

  Future<dynamic> delete(String path, {Object? data}) =>
      _send(() => _dio.delete<dynamic>(path, data: data, options: _options(true)));

  Future<dynamic> _send(Future<Response<dynamic>> Function() call) async {
    try {
      final response = await call();
      return response.data;
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  /// Uploads one file with `purpose` COMPLAINT_ATTACHMENT or RESUME.
  Future<UploadedFile> upload({
    required String filePath,
    required String fileName,
    required String purpose,
    UploadProgress? onProgress,
    CancelToken? cancelToken,
  }) async {
    Future<Response<dynamic>> send() async {
      final form = FormData.fromMap(<String, dynamic>{
        'purpose': purpose,
        'file': await MultipartFile.fromFile(filePath, filename: fileName),
      });
      return _dio.post<dynamic>(
        '/files',
        data: form,
        cancelToken: cancelToken,
        options: Options(
          extra: <String, dynamic>{'auth': true},
          sendTimeout: const Duration(minutes: 2),
        ),
        onSendProgress: (sent, total) {
          if (total > 0 && onProgress != null) onProgress(sent / total);
        },
      );
    }

    try {
      Response<dynamic> response;
      try {
        response = await send();
      } on DioException catch (e) {
        // The interceptor refreshes an expired session but cannot replay a
        // multipart body, so the form is rebuilt and sent once more.
        if (e.response?.statusCode == 401 && await _tokens.accessToken() != null) {
          response = await send();
        } else {
          rethrow;
        }
      }
      return UploadedFile.fromJson(asJson(response.data));
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  /// Set to false when the device clock makes fresh tokens look expired;
  /// renewal then waits for a 401 as before.
  bool _proactiveRefresh = true;

  /// The access token for an outgoing request, renewed first when it is about
  /// to lapse. Routes with optional sign-in (events, announcements) treat an
  /// expired token as anonymous instead of answering 401, so waiting for a 401
  /// would silently drop the user's registrations and audience.
  Future<String?> _tokenForRequest() async {
    final token = await _tokens.accessToken();
    if (token == null || !_proactiveRefresh || !_expiresSoon(token)) return token;
    final fresh = await _refreshSingleFlight();
    if (fresh == null) return token;
    if (_expiresSoon(fresh)) _proactiveRefresh = false;
    return fresh;
  }

  /// True when the JWT's `exp` is less than 30 seconds away by the device
  /// clock. Anything unreadable counts as not expiring.
  static bool _expiresSoon(String jwt) {
    try {
      final parts = jwt.split('.');
      if (parts.length != 3) return false;
      final payload = jsonDecode(utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))));
      if (payload is! Map) return false;
      final exp = payload['exp'];
      if (exp is! num) return false;
      final now = DateTime.now().millisecondsSinceEpoch / 1000;
      return exp - now < 30;
    } catch (_) {
      return false;
    }
  }

  Future<String?> _refreshSingleFlight() {
    final running = _refreshing;
    if (running != null) return running;
    final future = _refresh();
    _refreshing = future;
    unawaited(future.whenComplete(() {
      _refreshing = null;
    }));
    return future;
  }

  /// Never throws. Returns the new access token, or null when the session
  /// could not be renewed.
  Future<String?> _refresh() async {
    final refreshToken = await _tokens.refreshToken();
    if (refreshToken == null) return null;
    try {
      final response = await _bare.post<dynamic>(
        '/auth/refresh',
        data: <String, dynamic>{'refreshToken': refreshToken},
      );
      final json = asJson(response.data);
      final access = strOrNull(json['accessToken']);
      final refresh = strOrNull(json['refreshToken']);
      if (access == null || refresh == null) return null;
      await _tokens.save(access: access, refresh: refresh);
      return access;
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      // 401: invalid, reused or expired refresh token. 400: malformed.
      if (status == 401 || status == 400) await _expireSession();
      return null;
    } catch (e) {
      debugPrint('Token refresh failed: $e');
      return null;
    }
  }

  Future<void> _expireSession() async {
    await _tokens.clear();
    _onSessionExpired();
  }
}

class _AuthInterceptor extends Interceptor {
  _AuthInterceptor(this._client);

  final ApiClient _client;

  @override
  Future<void> onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    try {
      final lang = _client._language();
      options.headers['Accept-Language'] = lang;
      options.queryParameters = <String, dynamic>{...options.queryParameters, 'lang': lang};
      if (options.extra['auth'] != false) {
        final token = await _client._tokenForRequest();
        if (token != null) options.headers['Authorization'] = 'Bearer $token';
      }
    } catch (e) {
      debugPrint('Request setup failed: $e');
    }
    handler.next(options);
  }

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final options = err.requestOptions;
    if (err.response?.statusCode != 401 ||
        options.extra['auth'] == false ||
        options.extra['retried'] == true) {
      handler.next(err);
      return;
    }

    final data = err.response?.data;
    final code = data is Map ? str(asJson(data['error'])['code']) : '';
    if (code == 'ACCOUNT_NOT_FOUND' || code == 'ACCOUNT_DISABLED') {
      await _client._expireSession();
      handler.next(err);
      return;
    }

    String? fresh;
    try {
      final sent = options.headers['Authorization'];
      final current = await _client._tokens.accessToken();
      if (current != null && sent is String && sent != 'Bearer $current') {
        // Another request renewed the session while this one was in flight.
        fresh = current;
      } else {
        fresh = await _client._refreshSingleFlight();
      }
    } catch (_) {
      fresh = null;
    }

    if (fresh == null || options.data is FormData) {
      handler.next(err);
      return;
    }

    options.extra['retried'] = true;
    try {
      final response = await _client._dio.fetch<dynamic>(options);
      handler.resolve(response);
    } on DioException catch (e) {
      handler.next(e);
    }
  }
}
