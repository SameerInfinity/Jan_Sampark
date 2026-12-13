import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/paged.dart';
import '../../../core/api/providers.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/utils/json.dart';

class SchemeSummary {
  const SchemeSummary({
    required this.id,
    required this.slug,
    required this.title,
    required this.summary,
    required this.category,
    required this.level,
    required this.department,
    required this.lastVerifiedAt,
  });

  factory SchemeSummary.fromJson(Json json) => SchemeSummary(
        id: str(json['id']),
        slug: str(json['slug']),
        title: str(json['title']),
        summary: str(json['summary']),
        category: str(json['category']),
        level: str(json['level'], 'STATE'),
        department: strOrNull(json['department']),
        lastVerifiedAt: dateOrNull(json['lastVerifiedAt']),
      );

  final String id;
  final String slug;
  final String title;
  final String summary;

  /// Stored in English ("Agriculture"); the app translates known names.
  final String category;

  /// CENTRAL, STATE or LOCAL.
  final String level;
  final String? department;
  final DateTime? lastVerifiedAt;
}

class SchemeDetail {
  const SchemeDetail({
    required this.summary,
    required this.description,
    required this.eligibility,
    required this.documentsRequired,
    required this.applicationProcess,
    required this.officialUrl,
    required this.updatedAt,
    required this.disclaimer,
  });

  factory SchemeDetail.fromJson(Json json) => SchemeDetail(
        summary: SchemeSummary.fromJson(json),
        description: str(json['description']),
        eligibility: strList(json['eligibility']),
        documentsRequired: strList(json['documentsRequired']),
        applicationProcess: strOrNull(json['applicationProcess']),
        officialUrl: strOrNull(json['officialUrl']),
        updatedAt: dateOrNull(json['updatedAt']),
        disclaimer: strOrNull(json['disclaimer']),
      );

  final SchemeSummary summary;
  final String description;
  final List<String> eligibility;
  final List<String> documentsRequired;
  final String? applicationProcess;
  final String? officialUrl;
  final DateTime? updatedAt;
  final String? disclaimer;
}

class SchemeCategoryCount {
  const SchemeCategoryCount(this.name, this.count);

  final String name;
  final int count;
}

class SchemesPage {
  const SchemesPage({required this.page, required this.categories, required this.disclaimer});

  final Paged<SchemeSummary> page;
  final List<SchemeCategoryCount> categories;
  final String? disclaimer;
}

class SchemeQuery {
  const SchemeQuery({this.q = '', this.category, this.level});

  final String q;
  final String? category;
  final String? level;

  @override
  bool operator ==(Object other) =>
      other is SchemeQuery && other.q == q && other.category == category && other.level == level;

  @override
  int get hashCode => Object.hash(q, category, level);
}

class SchemesApi {
  SchemesApi(this._api);

  final ApiClient _api;

  Future<SchemesPage> list(SchemeQuery query, {int page = 1}) async {
    final category = query.category;
    final level = query.level;
    final json = asJson(await _api.get('/schemes', auth: false, query: <String, dynamic>{
      'page': page,
      'pageSize': 20,
      if (query.q.isNotEmpty) 'q': query.q,
      if (category != null) 'category': category,
      if (level != null) 'level': level,
    }));
    return SchemesPage(
      page: Paged.fromJson(json, SchemeSummary.fromJson),
      categories: asJsonList(json['categories'])
          .map((c) => SchemeCategoryCount(str(c['name']), intOf(c['count'])))
          .where((c) => c.name.isNotEmpty)
          .toList(),
      disclaimer: strOrNull(json['disclaimer']),
    );
  }

  Future<SchemeDetail> detail(String idOrSlug) async =>
      SchemeDetail.fromJson(asJson(await _api.get('/schemes/${Uri.encodeComponent(idOrSlug)}', auth: false)));
}

final schemesApiProvider = Provider<SchemesApi>((ref) => SchemesApi(ref.watch(apiClientProvider)));

/// The category list, read from the first page of an unfiltered query.
final schemeCategoriesProvider = FutureProvider<List<SchemeCategoryCount>>((ref) async {
  ref.watch(localeControllerProvider);
  final first = await ref.watch(schemesApiProvider).list(const SchemeQuery());
  return first.categories;
});

final schemeDetailProvider = FutureProvider.autoDispose.family<SchemeDetail, String>((ref, id) {
  ref.watch(localeControllerProvider);
  return ref.watch(schemesApiProvider).detail(id);
});
