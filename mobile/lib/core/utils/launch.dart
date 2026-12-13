import 'package:url_launcher/url_launcher.dart';

import '../api/api_client.dart';
import '../api/file_view.dart';
import '../config.dart';
import 'json.dart';

/// Opens a link in the browser or the app registered for it. Returns false
/// when nothing could handle it.
Future<bool> openExternal(String url) async {
  final uri = Uri.tryParse(url);
  if (uri == null) return false;
  try {
    return await launchUrl(uri, mode: LaunchMode.externalApplication);
  } catch (_) {
    return false;
  }
}

/// Opens a file the API serves through a signed URL (PDFs, photos) in the
/// device's own viewer. Signed links stay valid for 10 minutes.
Future<bool> openSignedFile(String serverPath) => openExternal(absoluteUrl(serverPath));

/// Signed links expire after ten minutes, so a stored file is opened with a
/// fresh link from `GET /files/:id`, falling back to the one already held.
Future<bool> openStoredFile(ApiClient api, FileView file) async => openSignedFile(await freshFileUrl(api, file));

/// An absolute, newly signed link for a stored file, or the one already held
/// when a new one cannot be fetched.
Future<String> freshFileUrl(ApiClient api, FileView file) async {
  var url = file.url;
  try {
    final fresh = strOrNull(asJson(await api.get('/files/${file.id}'))['url']);
    if (fresh != null) url = fresh;
  } catch (_) {
    // The link from the record may still be valid.
  }
  return absoluteUrl(url);
}

Future<bool> callNumber(String phone) async {
  final digits = phone.replaceAll(RegExp(r'[^\d+]'), '');
  if (digits.isEmpty) return false;
  try {
    return await launchUrl(Uri(scheme: 'tel', path: digits));
  } catch (_) {
    return false;
  }
}

Future<bool> sendEmail(String address) async {
  try {
    return await launchUrl(Uri(scheme: 'mailto', path: address));
  } catch (_) {
    return false;
  }
}
