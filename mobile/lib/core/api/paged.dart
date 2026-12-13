import '../utils/json.dart';

/// A page of results: the API's `{items, page, pageSize, total}`.
class Paged<T> {
  const Paged({required this.items, required this.page, required this.pageSize, required this.total});

  factory Paged.fromJson(Json json, T Function(Json item) parse) {
    final items = asJsonList(json['items']).map(parse).toList();
    return Paged<T>(
      items: items,
      page: intOf(json['page'], 1),
      pageSize: intOf(json['pageSize'], items.isEmpty ? 1 : items.length),
      total: intOf(json['total'], items.length),
    );
  }

  final List<T> items;
  final int page;
  final int pageSize;
  final int total;

  bool get hasMore => page * pageSize < total;
}
