/// Client-side checks that mirror the server's zod schemas, so most mistakes
/// are caught with a localized message before a request is sent.
abstract final class Valid {
  /// Accepts 10 digits, +91, 91 or a leading 0. Returns the 10-digit number
  /// or null.
  static String? indianMobile(String input) {
    var v = input.replaceAll(RegExp(r'[\s\-()]'), '');
    if (v.startsWith('+')) v = v.substring(1);
    if (v.length == 11 && v.startsWith('0')) v = v.substring(1);
    if (v.length == 12 && v.startsWith('91')) v = v.substring(2);
    return RegExp(r'^[6-9]\d{9}$').hasMatch(v) ? v : null;
  }

  static bool otp(String v) => RegExp(r'^\d{6}$').hasMatch(v);

  static bool pincode(String v) => RegExp(r'^\d{6}$').hasMatch(v.trim());

  static bool email(String v) => RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$').hasMatch(v.trim());

  static bool url(String v) {
    final uri = Uri.tryParse(v.trim());
    return uri != null && (uri.scheme == 'http' || uri.scheme == 'https') && uri.host.isNotEmpty;
  }

  /// Docket numbers such as GRV-2026-000421.
  static bool docket(String v) => RegExp(r'^[A-Z]{3,4}-\d{4}-\d{3,6}$').hasMatch(v.trim().toUpperCase());

  static bool length(String v, int min, int max) {
    final n = v.trim().length;
    return n >= min && n <= max;
  }

  /// "Flutter, Node.js , SQL" → [Flutter, Node.js, SQL]
  static List<String> splitList(String v) =>
      v.split(',').map((e) => e.trim()).where((e) => e.isNotEmpty).toSet().take(30).toList();
}
