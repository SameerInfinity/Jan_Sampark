import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/paged.dart';
import '../../../core/api/providers.dart';
import '../../../core/config.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/utils/json.dart';

const List<String> announcementTypes = <String>[
  'GENERAL',
  'MEETING',
  'EVENT',
  'GRIEVANCE_UPDATE',
  'INTERNSHIP',
  'DEVELOPMENT',
  'PUBLIC_SERVICE',
  'NOTICE',
];

class Announcement {
  const Announcement({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.isPinned,
    required this.localityName,
    required this.imageUrl,
    required this.publishedAt,
    required this.expiresAt,
  });

  factory Announcement.fromJson(Json json) {
    final image = strOrNull(json['imageUrl']);
    final locality = json['locality'];
    return Announcement(
      id: str(json['id']),
      type: str(json['type'], 'GENERAL'),
      title: str(json['title']),
      body: str(json['body']),
      isPinned: boolOf(json['isPinned']),
      localityName: locality is Map ? strOrNull(locality['name']) : null,
      imageUrl: image == null ? null : absoluteUrl(image),
      publishedAt: dateOrNull(json['publishedAt']),
      expiresAt: dateOrNull(json['expiresAt']),
    );
  }

  final String id;
  final String type;
  final String title;
  final String body;
  final bool isPinned;

  /// Set when the announcement is only for one village or ward.
  final String? localityName;

  /// Absolute URL of a public image.
  final String? imageUrl;
  final DateTime? publishedAt;
  final DateTime? expiresAt;
}

class AnnouncementsApi {
  AnnouncementsApi(this._api);

  final ApiClient _api;

  Future<Paged<Announcement>> list({String? type, int page = 1, int pageSize = 20}) async {
    final json = await _api.get('/announcements', query: <String, dynamic>{
      'page': page,
      'pageSize': pageSize,
      if (type != null) 'type': type,
    });
    return Paged.fromJson(asJson(json), Announcement.fromJson);
  }

  Future<Announcement> detail(String id) async =>
      Announcement.fromJson(asJson(await _api.get('/announcements/$id')));
}

final announcementsApiProvider = Provider<AnnouncementsApi>((ref) => AnnouncementsApi(ref.watch(apiClientProvider)));

final announcementDetailProvider = FutureProvider.autoDispose.family<Announcement, String>((ref, id) {
  ref.watch(localeControllerProvider);
  return ref.watch(announcementsApiProvider).detail(id);
});

/// The three newest, for the home screen.
final latestAnnouncementsProvider = FutureProvider.autoDispose<List<Announcement>>((ref) async {
  ref.watch(localeControllerProvider);
  final page = await ref.watch(announcementsApiProvider).list(pageSize: 3);
  return page.items;
});
