import 'package:dio/dio.dart';

import '../utils/json.dart';

/// Every failed API call surfaces as an [ApiException].
///
/// The server sends `{error: {code, message, details?: {fields?}}}`; network
/// failures use the codes `NETWORK` and `TIMEOUT` so screens can branch on
/// `code` alone.
class ApiException implements Exception {
  ApiException({
    required this.code,
    required this.message,
    this.status,
    this.fields = const <String, String>{},
    this.details = const <String, dynamic>{},
  });

  factory ApiException.fromDio(DioException e) {
    final type = e.type;
    if (type == DioExceptionType.connectionTimeout ||
        type == DioExceptionType.sendTimeout ||
        type == DioExceptionType.receiveTimeout) {
      return ApiException(code: 'TIMEOUT', message: 'The server took too long to respond');
    }
    if (type == DioExceptionType.connectionError) {
      return ApiException(code: 'NETWORK', message: 'Could not reach the server');
    }
    if (type == DioExceptionType.cancel) {
      return ApiException(code: 'CANCELLED', message: 'Cancelled');
    }

    final response = e.response;
    if (response == null) {
      return ApiException(code: 'NETWORK', message: 'Could not reach the server');
    }
    final body = response.data;
    final error = body is Map ? asJson(body['error']) : <String, dynamic>{};
    final details = asJson(error['details']);
    final rawFields = asJson(details['fields']);
    return ApiException(
      status: response.statusCode,
      code: str(error['code'], response.statusCode == 401 ? 'UNAUTHORIZED' : 'HTTP_${response.statusCode}'),
      message: str(error['message']),
      details: details,
      fields: rawFields.map((key, value) => MapEntry(key, str(value))),
    );
  }

  final String code;
  final String message;
  final int? status;

  /// Field-level validation messages keyed by dotted path, e.g. `citizen.address`.
  final Map<String, String> fields;
  final Json details;

  bool get isNetwork => code == 'NETWORK' || code == 'TIMEOUT';

  @override
  String toString() => 'ApiException($status $code: $message)';
}
