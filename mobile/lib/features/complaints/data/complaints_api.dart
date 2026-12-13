import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/file_view.dart';
import '../../../core/api/paged.dart';
import '../../../core/api/providers.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/utils/json.dart';

export '../../../core/api/file_view.dart';

/// The complaint lifecycle, in order.
const List<String> complaintSteps = <String>['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

int complaintStepIndex(String status) {
  final i = complaintSteps.indexOf(status);
  return i < 0 ? 0 : i;
}

class NamedRef {
  const NamedRef({required this.id, required this.name, this.extra});

  factory NamedRef.fromJson(Json json, {String? extraKey}) => NamedRef(
        id: str(json['id']),
        name: str(json['name']),
        extra: extraKey == null ? null : strOrNull(json[extraKey]),
      );

  final String id;
  final String name;

  /// e.g. the category's lucide icon name or the locality type.
  final String? extra;
}

/// A row of "My complaints" (`complaint.serializer.ts → citizenListItem`).
class ComplaintSummary {
  const ComplaintSummary({
    required this.id,
    required this.trackingId,
    required this.title,
    required this.status,
    required this.statusLabel,
    required this.category,
    required this.locality,
    required this.createdAt,
    required this.updatedAt,
    required this.dueAt,
    required this.resolvedAt,
    required this.isOverdue,
    required this.attachmentCount,
  });

  factory ComplaintSummary.fromJson(Json json) => ComplaintSummary(
        id: str(json['id']),
        trackingId: str(json['trackingId']),
        title: str(json['title']),
        status: str(json['status'], 'SUBMITTED'),
        statusLabel: str(json['statusLabel']),
        category: NamedRef.fromJson(asJson(json['category']), extraKey: 'icon'),
        locality: NamedRef.fromJson(asJson(json['locality']), extraKey: 'type'),
        createdAt: dateOf(json['createdAt']),
        updatedAt: dateOrNull(json['updatedAt']),
        dueAt: dateOrNull(json['dueAt']),
        resolvedAt: dateOrNull(json['resolvedAt']),
        isOverdue: boolOf(json['isOverdue']),
        attachmentCount: intOf(json['attachmentCount']),
      );

  final String id;
  final String trackingId;
  final String title;
  final String status;
  final String statusLabel;
  final NamedRef category;
  final NamedRef locality;
  final DateTime createdAt;
  final DateTime? updatedAt;
  final DateTime? dueAt;
  final DateTime? resolvedAt;
  final bool isOverdue;
  final int attachmentCount;
}

class ComplaintEvent {
  const ComplaintEvent({
    required this.id,
    required this.type,
    required this.fromStatus,
    required this.toStatus,
    required this.toStatusLabel,
    required this.message,
    required this.byOffice,
    required this.createdAt,
  });

  factory ComplaintEvent.fromJson(Json json) => ComplaintEvent(
        id: str(json['id']),
        type: str(json['type']),
        fromStatus: strOrNull(json['fromStatus']),
        toStatus: strOrNull(json['toStatus']),
        toStatusLabel: strOrNull(json['toStatusLabel']),
        message: strOrNull(json['message']),
        byOffice: boolOf(json['byOffice']),
        createdAt: dateOf(json['createdAt']),
      );

  final String id;

  /// CREATED, STATUS_CHANGED, COMMENT, ASSIGNED, …
  final String type;
  final String? fromStatus;
  final String? toStatus;
  final String? toStatusLabel;
  final String? message;
  final bool byOffice;
  final DateTime createdAt;
}

class ComplaintDetail {
  const ComplaintDetail({
    required this.summary,
    required this.description,
    required this.address,
    required this.landmark,
    required this.department,
    required this.resolutionNote,
    required this.citizenRating,
    required this.citizenFeedback,
    required this.canGiveFeedback,
    required this.attachments,
    required this.timeline,
  });

  factory ComplaintDetail.fromJson(Json json) {
    final department = json['department'];
    final attachments = asJsonList(json['attachments']).map(FileView.fromJson).toList();
    final events = asJsonList(json['timeline']).map(ComplaintEvent.fromJson).toList();
    // Events written in one transaction can share a timestamp; keep them in
    // lifecycle order so "Submitted" never appears after "Under review".
    final indexed = events.asMap().entries.toList()
      ..sort((a, b) {
        final byTime = a.value.createdAt.compareTo(b.value.createdAt);
        if (byTime != 0) return byTime;
        final rank = _rank(a.value).compareTo(_rank(b.value));
        return rank != 0 ? rank : a.key.compareTo(b.key);
      });
    return ComplaintDetail(
      // citizenDetail has no attachmentCount (only the list row does).
      summary: ComplaintSummary.fromJson(
        json['attachmentCount'] == null ? <String, dynamic>{...json, 'attachmentCount': attachments.length} : json,
      ),
      description: str(json['description']),
      address: strOrNull(json['address']),
      landmark: strOrNull(json['landmark']),
      department: department is Map ? NamedRef.fromJson(asJson(department)) : null,
      resolutionNote: strOrNull(json['resolutionNote']),
      citizenRating: intOrNull(json['citizenRating']),
      citizenFeedback: strOrNull(json['citizenFeedback']),
      canGiveFeedback: boolOf(json['canGiveFeedback']),
      attachments: attachments,
      timeline: indexed.map((e) => e.value).toList(),
    );
  }

  static int _rank(ComplaintEvent e) {
    final to = e.toStatus;
    return to == null ? complaintSteps.length : complaintStepIndex(to);
  }

  final ComplaintSummary summary;
  final String description;
  final String? address;
  final String? landmark;
  final NamedRef? department;
  final String? resolutionNote;
  final int? citizenRating;
  final String? citizenFeedback;
  final bool canGiveFeedback;
  final List<FileView> attachments;
  final List<ComplaintEvent> timeline;

  String get id => summary.id;
  String get status => summary.status;
}

/// Which complaints to list.
enum ComplaintFilter { open, resolved, all }

class ComplaintsApi {
  ComplaintsApi(this._api);

  final ApiClient _api;

  Future<Paged<ComplaintSummary>> list({required ComplaintFilter filter, int page = 1}) async {
    final json = await _api.get('/complaints', query: <String, dynamic>{
      'status': filter.name,
      'page': page,
      'pageSize': 20,
    });
    return Paged.fromJson(asJson(json), ComplaintSummary.fromJson);
  }

  /// Accepts the id or the docket number. Only the user's own complaints.
  Future<ComplaintDetail> detail(String idOrTrackingId) async {
    final json = await _api.get('/complaints/${Uri.encodeComponent(idOrTrackingId)}');
    return ComplaintDetail.fromJson(asJson(json));
  }

  Future<ComplaintDetail> create({
    required String categoryId,
    required String title,
    required String description,
    String? localityId,
    String? address,
    String? landmark,
    List<String> attachmentIds = const <String>[],
  }) async {
    final json = await _api.post('/complaints', data: <String, dynamic>{
      'categoryId': categoryId,
      'title': title,
      'description': description,
      if (localityId != null) 'localityId': localityId,
      if (address != null && address.isNotEmpty) 'address': address,
      if (landmark != null && landmark.isNotEmpty) 'landmark': landmark,
      'attachmentIds': attachmentIds,
    });
    return ComplaintDetail.fromJson(asJson(json));
  }

  Future<void> feedback(String id, {required int rating, String? comment}) async {
    await _api.post('/complaints/$id/feedback', data: <String, dynamic>{
      'rating': rating,
      if (comment != null && comment.isNotEmpty) 'comment': comment,
    });
  }
}

final complaintsApiProvider = Provider<ComplaintsApi>((ref) => ComplaintsApi(ref.watch(apiClientProvider)));

final complaintDetailProvider = FutureProvider.autoDispose.family<ComplaintDetail, String>((ref, id) {
  ref.watch(localeControllerProvider);
  return ref.watch(complaintsApiProvider).detail(id);
});
