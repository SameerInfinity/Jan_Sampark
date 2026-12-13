import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/paged.dart';
import '../../../core/api/providers.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/utils/json.dart';
import '../../../core/utils/revision.dart';

class MyRegistration {
  const MyRegistration({required this.id, required this.attendees, required this.status});

  factory MyRegistration.fromJson(Json json) => MyRegistration(
        id: str(json['id']),
        attendees: intOf(json['attendees'], 1),
        status: str(json['status'], 'REGISTERED'),
      );

  final String id;
  final int attendees;

  /// REGISTERED, ATTENDED or CANCELLED.
  final String status;

  bool get active => status != 'CANCELLED';
}

class PublicEvent {
  const PublicEvent({
    required this.id,
    required this.title,
    required this.description,
    required this.type,
    required this.venue,
    required this.localityName,
    required this.startsAt,
    required this.endsAt,
    required this.status,
    required this.capacity,
    required this.registeredCount,
    required this.seatsLeft,
    required this.registrationOpen,
    required this.myRegistration,
  });

  factory PublicEvent.fromJson(Json json) {
    final locality = json['locality'];
    final mine = json['myRegistration'];
    return PublicEvent(
      id: str(json['id']),
      title: str(json['title']),
      description: str(json['description']),
      type: str(json['type'], 'OTHER'),
      venue: str(json['venue']),
      localityName: locality is Map ? strOrNull(locality['name']) : null,
      startsAt: dateOf(json['startsAt']),
      endsAt: dateOrNull(json['endsAt']),
      status: str(json['status'], 'PUBLISHED'),
      capacity: intOrNull(json['capacity']),
      registeredCount: intOf(json['registeredCount']),
      seatsLeft: intOrNull(json['seatsLeft']),
      registrationOpen: boolOf(json['registrationOpen']),
      myRegistration: mine is Map ? MyRegistration.fromJson(asJson(mine)) : null,
    );
  }

  final String id;
  final String title;
  final String description;

  /// PUBLIC_MEETING, JANATA_DARBAR, HEALTH_CAMP, WORKSHOP, PROGRAM or OTHER.
  final String type;
  final String venue;
  final String? localityName;
  final DateTime startsAt;
  final DateTime? endsAt;

  /// PUBLISHED, COMPLETED or CANCELLED.
  final String status;
  final int? capacity;
  final int registeredCount;
  final int? seatsLeft;
  final bool registrationOpen;
  final MyRegistration? myRegistration;

  bool get isRegistered => myRegistration?.active ?? false;
  bool get isCancelled => status == 'CANCELLED';
  bool get isPast => startsAt.isBefore(DateTime.now());
}

enum EventWhen { upcoming, past }

class EventsApi {
  EventsApi(this._api);

  final ApiClient _api;

  Future<Paged<PublicEvent>> list({EventWhen when = EventWhen.upcoming, int page = 1, int pageSize = 20}) async {
    final json = await _api.get('/events', query: <String, dynamic>{
      'when': when.name,
      'page': page,
      'pageSize': pageSize,
    });
    return Paged.fromJson(asJson(json), PublicEvent.fromJson);
  }

  Future<List<PublicEvent>> mine() async {
    final json = asJson(await _api.get('/events/registrations/mine'));
    return asJsonList(json['items']).map(PublicEvent.fromJson).toList();
  }

  Future<PublicEvent> detail(String id) async => PublicEvent.fromJson(asJson(await _api.get('/events/$id')));

  Future<PublicEvent> register(String id, int attendees) async => PublicEvent.fromJson(
        asJson(await _api.post('/events/$id/register', data: <String, dynamic>{'attendees': attendees})),
      );

  Future<PublicEvent> cancel(String id) async => PublicEvent.fromJson(asJson(await _api.delete('/events/$id/register')));
}

final eventsApiProvider = Provider<EventsApi>((ref) => EventsApi(ref.watch(apiClientProvider)));

final eventDetailProvider = FutureProvider.autoDispose.family<PublicEvent, String>((ref, id) {
  ref.watch(localeControllerProvider);
  ref.watch(eventsRevision);
  return ref.watch(eventsApiProvider).detail(id);
});

final myEventsProvider = FutureProvider.autoDispose<List<PublicEvent>>((ref) {
  ref.watch(localeControllerProvider);
  ref.watch(eventsRevision);
  return ref.watch(eventsApiProvider).mine();
});

/// The next three, for the home screen.
final upcomingEventsProvider = FutureProvider.autoDispose<List<PublicEvent>>((ref) async {
  ref.watch(localeControllerProvider);
  ref.watch(eventsRevision);
  final page = await ref.watch(eventsApiProvider).list(pageSize: 3);
  return page.items;
});
