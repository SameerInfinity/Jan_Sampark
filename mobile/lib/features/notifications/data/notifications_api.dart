import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/paged.dart';
import '../../../core/api/providers.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/utils/json.dart';
import '../../../core/utils/revision.dart';

class AppNotification {
  const AppNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.data,
    required this.readAt,
    required this.createdAt,
  });

  factory AppNotification.fromJson(Json json) => AppNotification(
        id: str(json['id']),
        type: str(json['type'], 'SYSTEM'),
        title: str(json['title']),
        body: str(json['body']),
        data: asJson(json['data']),
        readAt: dateOrNull(json['readAt']),
        createdAt: dateOf(json['createdAt']),
      );

  final String id;

  /// COMPLAINT_UPDATE, APPLICATION_UPDATE, APPOINTMENT_UPDATE, EVENT_UPDATE,
  /// ANNOUNCEMENT or SYSTEM.
  final String type;

  /// Written by the server in the user's language.
  final String title;
  final String body;
  final Json data;
  final DateTime? readAt;
  final DateTime createdAt;

  bool get unread => readAt == null;
}

class NotificationsApi {
  NotificationsApi(this._api);

  final ApiClient _api;

  Future<Paged<AppNotification>> list({int page = 1}) async {
    final json = await _api.get('/notifications', query: <String, dynamic>{'page': page, 'pageSize': 20});
    return Paged.fromJson(asJson(json), AppNotification.fromJson);
  }

  Future<int> unreadCount() async => intOf(asJson(await _api.get('/notifications/unread-count'))['unreadCount']);

  Future<void> markRead(String id) async {
    await _api.post('/notifications/$id/read');
  }

  Future<void> markAllRead() async {
    await _api.post('/notifications/read-all');
  }
}

final notificationsApiProvider = Provider<NotificationsApi>((ref) => NotificationsApi(ref.watch(apiClientProvider)));

/// The badge on the bell. Reloaded on a timer, on app resume, when a push
/// arrives and after the list changes.
final unreadCountProvider = FutureProvider<int>((ref) async {
  ref.watch(notificationsRevision);
  final signedIn = ref.watch(authControllerProvider.select((s) => s.isSignedIn));
  if (!signedIn) return 0;
  return ref.watch(notificationsApiProvider).unreadCount();
});
