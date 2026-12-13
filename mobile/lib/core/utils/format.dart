import 'package:intl/intl.dart';

import '../l10n/app_lang.dart';

/// India Standard Time has no daylight saving, so a fixed offset is exact.
const Duration _istOffset = Duration(hours: 5, minutes: 30);

/// Server timestamps are UTC. Shifting a UTC [DateTime] by the IST offset and
/// formatting its fields gives IST wall-clock time on any device time zone.
DateTime toIst(DateTime dt) => dt.toUtc().add(_istOffset);

/// Today's date in IST, at midnight (as a UTC-flagged value).
DateTime todayIst() {
  final now = toIst(DateTime.now());
  return DateTime.utc(now.year, now.month, now.day);
}

DateFormat _format(String pattern, AppLang lang) {
  try {
    // Western digits everywhere so dates sit well next to docket numbers.
    return DateFormat(pattern, lang.code)..useNativeDigits = false;
  } catch (_) {
    return DateFormat(pattern, 'en');
  }
}

String _apply(String pattern, DateTime? dt, AppLang lang, {bool shift = true}) {
  if (dt == null) return '';
  final value = shift ? toIst(dt) : dt.toUtc();
  try {
    return _format(pattern, lang).format(value);
  } catch (_) {
    return DateFormat(pattern, 'en').format(value);
  }
}

/// 13 Dec 2026
String fmtDate(DateTime? dt, AppLang lang) => _apply('d MMM y', dt, lang);

/// AM/PM written out: the Marathi locale data abbreviates it to a single letter,
/// and AM/PM is what Indian government apps use in every language.
String _meridiem(DateTime? dt) => dt == null ? '' : (toIst(dt).hour < 12 ? ' AM' : ' PM');

/// 13 Dec 2026, 4:30 PM
String fmtDateTime(DateTime? dt, AppLang lang) => dt == null ? '' : _apply('d MMM y, h:mm', dt, lang) + _meridiem(dt);

/// 4:30 PM
String fmtTime(DateTime? dt, AppLang lang) => dt == null ? '' : _apply('h:mm', dt, lang) + _meridiem(dt);

/// Sunday, 13 December
String fmtLongDay(DateTime? dt, AppLang lang) => _apply('EEEE, d MMMM', dt, lang);

/// Sun, 13 Dec
String fmtShortDay(DateTime? dt, AppLang lang) => _apply('EEE, d MMM', dt, lang);

/// 13
String fmtDayNumber(DateTime? dt, AppLang lang) => _apply('d', dt, lang);

/// Dec
String fmtMonthShort(DateTime? dt, AppLang lang) => _apply('MMM', dt, lang);

/// For values stored as a calendar date (`@db.Date`), which arrive as
/// midnight UTC: format without shifting.
String fmtCalendarDate(DateTime? dt, AppLang lang) => _apply('d MMM y', dt, lang, shift: false);

/// yyyy-MM-dd for the API.
String isoDay(DateTime dt) {
  final y = dt.year.toString().padLeft(4, '0');
  final m = dt.month.toString().padLeft(2, '0');
  final d = dt.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}

/// Same calendar day in IST.
bool sameIstDay(DateTime a, DateTime b) {
  final x = toIst(a);
  final y = toIst(b);
  return x.year == y.year && x.month == y.month && x.day == y.day;
}

/// 12,000 with Indian grouping (1,00,000).
String fmtNumber(num value) {
  try {
    return NumberFormat.decimalPattern('en_IN').format(value);
  } catch (_) {
    return value.toString();
  }
}

/// ₹12,000
String fmtRupees(num value) => '₹${fmtNumber(value)}';

/// 2.4 MB / 320 KB
String fmtBytes(int bytes) {
  if (bytes >= 1024 * 1024) return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  if (bytes >= 1024) return '${(bytes / 1024).round()} KB';
  return '$bytes B';
}

/// 919876543210 → +91 98765 43210
String fmtPhone(String? phone) {
  if (phone == null || phone.isEmpty) return '';
  final digits = phone.replaceAll(RegExp(r'\D'), '');
  if (digits.length == 12 && digits.startsWith('91')) {
    return '+91 ${digits.substring(2, 7)} ${digits.substring(7)}';
  }
  if (digits.length == 10) return '+91 ${digits.substring(0, 5)} ${digits.substring(5)}';
  return phone;
}
