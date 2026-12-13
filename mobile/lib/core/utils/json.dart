/// Small, forgiving readers for decoded JSON. Models are written by hand,
/// so every field goes through one of these instead of a bare cast.
typedef Json = Map<String, dynamic>;

Json asJson(Object? value) {
  if (value is Map<String, dynamic>) return value;
  if (value is Map) return value.map((key, v) => MapEntry(key.toString(), v));
  return <String, dynamic>{};
}

List<Json> asJsonList(Object? value) {
  if (value is List) return value.map(asJson).toList();
  return <Json>[];
}

String str(Object? value, [String fallback = '']) => value == null ? fallback : value.toString();

String? strOrNull(Object? value) {
  if (value == null) return null;
  final s = value.toString();
  return s.isEmpty ? null : s;
}

int intOf(Object? value, [int fallback = 0]) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value) ?? fallback;
  return fallback;
}

int? intOrNull(Object? value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value);
  return null;
}

double? doubleOrNull(Object? value) {
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value);
  return null;
}

bool boolOf(Object? value, [bool fallback = false]) => value is bool ? value : fallback;

DateTime? dateOrNull(Object? value) => value is String ? DateTime.tryParse(value) : null;

DateTime dateOf(Object? value) => dateOrNull(value) ?? DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);

List<String> strList(Object? value) {
  if (value is! List) return <String>[];
  return value.where((e) => e != null).map((e) => e.toString()).toList();
}
