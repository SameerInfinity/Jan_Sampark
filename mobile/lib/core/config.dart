/// Build-time configuration.
///
/// The API host is passed with `--dart-define`:
///
///   flutter run --dart-define=API_URL=http://192.168.1.20:4000
///
/// The default reaches the host machine from the Android emulator.
const String apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://10.0.2.2:4000');

/// Every endpoint is versioned under /api/v1.
const String apiBase = '$apiUrl/api/v1';

const String appVersion = '1.0.0';

/// Turns a server-relative path such as `/api/v1/files/<id>/content?token=…`
/// into an absolute URL on the configured API host.
String absoluteUrl(String pathOrUrl) {
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) return pathOrUrl;
  final base = apiUrl.endsWith('/') ? apiUrl.substring(0, apiUrl.length - 1) : apiUrl;
  return pathOrUrl.startsWith('/') ? '$base$pathOrUrl' : '$base/$pathOrUrl';
}
