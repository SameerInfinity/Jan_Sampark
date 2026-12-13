import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/providers.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/utils/json.dart';
import '../../../core/utils/revision.dart';

class AppointmentSlot {
  const AppointmentSlot({
    required this.id,
    required this.startsAt,
    required this.endsAt,
    required this.location,
    required this.capacity,
    required this.available,
  });

  factory AppointmentSlot.fromJson(Json json) => AppointmentSlot(
        id: str(json['id']),
        startsAt: dateOf(json['startsAt']),
        endsAt: dateOrNull(json['endsAt']),
        location: str(json['location']),
        capacity: intOf(json['capacity'], 1),
        available: intOf(json['available'], 1),
      );

  final String id;
  final DateTime startsAt;
  final DateTime? endsAt;
  final String location;
  final int capacity;
  final int available;
}

class ReasonOption {
  const ReasonOption(this.value, this.label);

  final String value;
  final String label;
}

class SlotsAndReasons {
  const SlotsAndReasons(this.slots, this.reasons);

  final List<AppointmentSlot> slots;
  final List<ReasonOption> reasons;
}

class RelatedComplaint {
  const RelatedComplaint({required this.id, required this.trackingId, required this.title, required this.status});

  factory RelatedComplaint.fromJson(Json json) => RelatedComplaint(
        id: str(json['id']),
        trackingId: str(json['trackingId']),
        title: str(json['title']),
        status: str(json['status']),
      );

  final String id;
  final String trackingId;
  final String title;
  final String status;
}

class Appointment {
  const Appointment({
    required this.id,
    required this.referenceNo,
    required this.reason,
    required this.reasonLabel,
    required this.purpose,
    required this.preferredDate,
    required this.slot,
    required this.peopleCount,
    required this.relatedComplaint,
    required this.status,
    required this.scheduledAt,
    required this.location,
    required this.officeNote,
    required this.canCancel,
    required this.createdAt,
  });

  factory Appointment.fromJson(Json json) {
    final slot = json['slot'];
    final related = json['relatedComplaint'];
    return Appointment(
      id: str(json['id']),
      referenceNo: str(json['referenceNo']),
      reason: str(json['reason'], 'OTHER'),
      reasonLabel: str(json['reasonLabel']),
      purpose: str(json['purpose']),
      preferredDate: dateOrNull(json['preferredDate']),
      slot: slot is Map ? AppointmentSlot.fromJson(asJson(slot)) : null,
      peopleCount: intOf(json['peopleCount'], 1),
      relatedComplaint: related is Map ? RelatedComplaint.fromJson(asJson(related)) : null,
      status: str(json['status'], 'REQUESTED'),
      scheduledAt: dateOrNull(json['scheduledAt']),
      location: strOrNull(json['location']),
      officeNote: strOrNull(json['officeNote']),
      canCancel: boolOf(json['canCancel']),
      createdAt: dateOf(json['createdAt']),
    );
  }

  final String id;
  final String referenceNo;
  final String reason;

  /// Localized by the server.
  final String reasonLabel;
  final String purpose;

  /// A calendar date (`@db.Date`, arrives as midnight UTC) even when a slot
  /// was chosen; format it with fmtCalendarDate, never with an IST shift.
  final DateTime? preferredDate;
  final AppointmentSlot? slot;
  final int peopleCount;
  final RelatedComplaint? relatedComplaint;

  /// REQUESTED, CONFIRMED, RESCHEDULED, REJECTED, CANCELLED or COMPLETED.
  final String status;

  /// Set by the office when it confirms or reschedules.
  final DateTime? scheduledAt;
  final String? location;
  final String? officeNote;
  final bool canCancel;
  final DateTime createdAt;

  /// The time to show: the office's, then the slot's.
  DateTime? get when => scheduledAt ?? slot?.startsAt;

  String? get where {
    final office = location;
    if (office != null && office.isNotEmpty) return office;
    return slot?.location;
  }
}

class AppointmentsApi {
  AppointmentsApi(this._api);

  final ApiClient _api;

  Future<SlotsAndReasons> slots() async {
    final json = asJson(await _api.get('/appointments/slots'));
    return SlotsAndReasons(
      asJsonList(json['items']).map(AppointmentSlot.fromJson).toList(),
      asJsonList(json['reasons']).map((r) => ReasonOption(str(r['value']), str(r['label']))).toList(),
    );
  }

  Future<List<Appointment>> mine() async {
    final json = asJson(await _api.get('/appointments'));
    return asJsonList(json['items']).map(Appointment.fromJson).toList();
  }

  Future<Appointment> detail(String id) async => Appointment.fromJson(asJson(await _api.get('/appointments/$id')));

  Future<Appointment> request({
    required String reason,
    required String purpose,
    required String preferredDate,
    String? slotId,
    int peopleCount = 1,
    String? relatedComplaintId,
  }) async {
    final json = await _api.post('/appointments', data: <String, dynamic>{
      'reason': reason,
      'purpose': purpose,
      'preferredDate': preferredDate,
      if (slotId != null) 'slotId': slotId,
      'peopleCount': peopleCount,
      if (relatedComplaintId != null) 'relatedComplaintId': relatedComplaintId,
    });
    return Appointment.fromJson(asJson(json));
  }

  Future<Appointment> cancel(String id) async =>
      Appointment.fromJson(asJson(await _api.post('/appointments/$id/cancel')));
}

final appointmentsApiProvider = Provider<AppointmentsApi>((ref) => AppointmentsApi(ref.watch(apiClientProvider)));

final myAppointmentsProvider = FutureProvider.autoDispose<List<Appointment>>((ref) {
  ref.watch(localeControllerProvider);
  ref.watch(appointmentsRevision);
  return ref.watch(appointmentsApiProvider).mine();
});

final appointmentDetailProvider = FutureProvider.autoDispose.family<Appointment, String>((ref, id) {
  ref.watch(localeControllerProvider);
  ref.watch(appointmentsRevision);
  return ref.watch(appointmentsApiProvider).detail(id);
});

final slotsProvider = FutureProvider.autoDispose<SlotsAndReasons>((ref) {
  ref.watch(localeControllerProvider);
  return ref.watch(appointmentsApiProvider).slots();
});
