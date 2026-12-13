import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/file_view.dart';
import '../../../core/api/paged.dart';
import '../../../core/api/providers.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/utils/json.dart';
import '../../../core/utils/revision.dart';

/// The application lifecycle shown as steps (REJECTED and WITHDRAWN end it).
const List<String> applicationSteps = <String>['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'SELECTED', 'COMPLETED'];

class Internship {
  const Internship({
    required this.id,
    required this.code,
    required this.title,
    required this.department,
    required this.description,
    required this.responsibilities,
    required this.eligibility,
    required this.skillsRequired,
    required this.location,
    required this.mode,
    required this.durationWeeks,
    required this.stipend,
    required this.openings,
    required this.startDate,
    required this.applicationDeadline,
    required this.isAcceptingApplications,
    required this.myApplicationId,
    required this.myApplicationStatus,
  });

  factory Internship.fromJson(Json json) {
    final mine = json['myApplication'];
    final mineJson = mine is Map ? asJson(mine) : null;
    return Internship(
      id: str(json['id']),
      code: str(json['code']),
      title: str(json['title']),
      department: str(json['department']),
      description: str(json['description']),
      responsibilities: strList(json['responsibilities']),
      eligibility: str(json['eligibility']),
      skillsRequired: strList(json['skillsRequired']),
      location: str(json['location']),
      mode: str(json['mode'], 'ONSITE'),
      durationWeeks: intOf(json['durationWeeks']),
      stipend: intOrNull(json['stipend']),
      openings: intOf(json['openings'], 1),
      startDate: dateOrNull(json['startDate']),
      applicationDeadline: dateOrNull(json['applicationDeadline']),
      isAcceptingApplications: boolOf(json['isAcceptingApplications']),
      myApplicationId: mineJson == null ? null : strOrNull(mineJson['id']),
      // The list sends `myApplicationStatus`; the detail sends `myApplication`.
      myApplicationStatus: mineJson == null ? strOrNull(json['myApplicationStatus']) : strOrNull(mineJson['status']),
    );
  }

  final String id;
  final String code;
  final String title;
  final String department;
  final String description;
  final List<String> responsibilities;
  final String eligibility;
  final List<String> skillsRequired;
  final String location;

  /// ONSITE, REMOTE or HYBRID.
  final String mode;
  final int durationWeeks;

  /// Monthly, in rupees. Null or 0 means unpaid.
  final int? stipend;
  final int openings;
  final DateTime? startDate;
  final DateTime? applicationDeadline;
  final bool isAcceptingApplications;
  final String? myApplicationId;
  final String? myApplicationStatus;

  bool get isPaid => (stipend ?? 0) > 0;

  /// Applied and not withdrawn.
  bool get hasActiveApplication => myApplicationStatus != null && myApplicationStatus != 'WITHDRAWN';
}

class InternshipRef {
  const InternshipRef({required this.id, required this.code, required this.title, required this.department, required this.mode});

  factory InternshipRef.fromJson(Json json) => InternshipRef(
        id: str(json['id']),
        code: str(json['code']),
        title: str(json['title']),
        department: str(json['department']),
        mode: str(json['mode'], 'ONSITE'),
      );

  final String id;
  final String code;
  final String title;
  final String department;
  final String mode;
}

class ApplicationSummary {
  const ApplicationSummary({
    required this.id,
    required this.referenceNo,
    required this.status,
    required this.createdAt,
    required this.internship,
    required this.placementStatus,
    required this.hasCertificate,
  });

  factory ApplicationSummary.fromJson(Json json) => ApplicationSummary(
        id: str(json['id']),
        referenceNo: str(json['referenceNo']),
        status: str(json['status'], 'APPLIED'),
        createdAt: dateOf(json['createdAt']),
        internship: InternshipRef.fromJson(asJson(json['internship'])),
        placementStatus: strOrNull(json['placementStatus']),
        hasCertificate: boolOf(json['hasCertificate']),
      );

  final String id;
  final String referenceNo;
  final String status;
  final DateTime createdAt;
  final InternshipRef internship;
  final String? placementStatus;
  final bool hasCertificate;
}

class Placement {
  const Placement({
    required this.status,
    required this.joiningDate,
    required this.endDate,
    required this.mentorName,
    required this.reportingLocation,
    required this.offerNote,
    required this.respondedAt,
  });

  factory Placement.fromJson(Json json) => Placement(
        status: str(json['status'], 'OFFERED'),
        joiningDate: dateOrNull(json['joiningDate']),
        endDate: dateOrNull(json['endDate']),
        mentorName: strOrNull(json['mentorName']),
        reportingLocation: strOrNull(json['reportingLocation']),
        offerNote: strOrNull(json['offerNote']),
        respondedAt: dateOrNull(json['respondedAt']),
      );

  /// OFFERED, CONFIRMED, DECLINED, ONGOING, COMPLETED or CANCELLED.
  final String status;
  final DateTime? joiningDate;
  final DateTime? endDate;
  final String? mentorName;
  final String? reportingLocation;
  final String? offerNote;
  final DateTime? respondedAt;
}

class CertificateRef {
  const CertificateRef({
    required this.id,
    required this.certificateNo,
    required this.verificationCode,
    required this.issuedAt,
    required this.revoked,
    required this.file,
    this.internshipTitle,
    this.applicationReferenceNo,
  });

  factory CertificateRef.fromJson(Json json) {
    final file = json['file'];
    return CertificateRef(
      id: str(json['id']),
      certificateNo: str(json['certificateNo']),
      verificationCode: str(json['verificationCode']),
      issuedAt: dateOrNull(json['issuedAt']),
      revoked: boolOf(json['revoked']),
      file: file is Map ? FileView.fromJson(asJson(file)) : null,
      internshipTitle: strOrNull(json['internshipTitle']),
      applicationReferenceNo: strOrNull(json['applicationReferenceNo']),
    );
  }

  final String id;
  final String certificateNo;
  final String verificationCode;
  final DateTime? issuedAt;
  final bool revoked;
  final FileView? file;
  final String? internshipTitle;
  final String? applicationReferenceNo;
}

class ApplicationEvent {
  const ApplicationEvent({required this.id, required this.toStatus, required this.message, required this.createdAt});

  factory ApplicationEvent.fromJson(Json json) => ApplicationEvent(
        id: str(json['id']),
        toStatus: strOrNull(json['toStatus']),
        message: strOrNull(json['message']),
        createdAt: dateOf(json['createdAt']),
      );

  final String id;
  final String? toStatus;
  final String? message;
  final DateTime createdAt;
}

class ApplicationDetail {
  const ApplicationDetail({
    required this.id,
    required this.referenceNo,
    required this.status,
    required this.coverLetter,
    required this.createdAt,
    required this.internship,
    required this.resume,
    required this.placement,
    required this.certificate,
    required this.canWithdraw,
    required this.canRespondToOffer,
    required this.timeline,
  });

  factory ApplicationDetail.fromJson(Json json) {
    final resume = json['resume'];
    final placement = json['placement'];
    final certificate = json['certificate'];
    return ApplicationDetail(
      id: str(json['id']),
      referenceNo: str(json['referenceNo']),
      status: str(json['status'], 'APPLIED'),
      coverLetter: strOrNull(json['coverLetter']),
      createdAt: dateOf(json['createdAt']),
      internship: Internship.fromJson(asJson(json['internship'])),
      resume: resume is Map ? FileView.fromJson(asJson(resume)) : null,
      placement: placement is Map ? Placement.fromJson(asJson(placement)) : null,
      certificate: certificate is Map ? CertificateRef.fromJson(asJson(certificate)) : null,
      canWithdraw: boolOf(json['canWithdraw']),
      canRespondToOffer: boolOf(json['canRespondToOffer']),
      timeline: asJsonList(json['timeline']).map(ApplicationEvent.fromJson).toList(),
    );
  }

  final String id;
  final String referenceNo;
  final String status;
  final String? coverLetter;
  final DateTime createdAt;
  final Internship internship;
  final FileView? resume;
  final Placement? placement;
  final CertificateRef? certificate;
  final bool canWithdraw;
  final bool canRespondToOffer;
  final List<ApplicationEvent> timeline;
}

class InternshipQuery {
  const InternshipQuery({this.q = '', this.mode, this.paid});

  final String q;
  final String? mode;
  final bool? paid;

  @override
  bool operator ==(Object other) => other is InternshipQuery && other.q == q && other.mode == mode && other.paid == paid;

  @override
  int get hashCode => Object.hash(q, mode, paid);
}

class InternshipsApi {
  InternshipsApi(this._api);

  final ApiClient _api;

  Future<Paged<Internship>> list(InternshipQuery query, {int page = 1}) async {
    final mode = query.mode;
    final paid = query.paid;
    final json = await _api.get('/internships', query: <String, dynamic>{
      'page': page,
      'pageSize': 20,
      if (query.q.isNotEmpty) 'q': query.q,
      if (mode != null) 'mode': mode,
      if (paid != null) 'paid': paid ? 'true' : 'false',
    });
    return Paged.fromJson(asJson(json), Internship.fromJson);
  }

  Future<Internship> detail(String id) async => Internship.fromJson(asJson(await _api.get('/internships/$id')));

  Future<ApplicationDetail> apply(String internshipId, {String? coverLetter, String? resumeFileId}) async {
    final json = await _api.post('/internships/$internshipId/apply', data: <String, dynamic>{
      if (coverLetter != null && coverLetter.isNotEmpty) 'coverLetter': coverLetter,
      if (resumeFileId != null) 'resumeFileId': resumeFileId,
    });
    return ApplicationDetail.fromJson(asJson(json));
  }

  Future<List<ApplicationSummary>> applications() async {
    final json = asJson(await _api.get('/applications'));
    return asJsonList(json['items']).map(ApplicationSummary.fromJson).toList();
  }

  Future<ApplicationDetail> application(String id) async =>
      ApplicationDetail.fromJson(asJson(await _api.get('/applications/$id')));

  Future<ApplicationDetail> withdraw(String id) async =>
      ApplicationDetail.fromJson(asJson(await _api.post('/applications/$id/withdraw')));

  Future<ApplicationDetail> respondToOffer(String id, {required bool accept, String? note}) async {
    final json = await _api.post('/applications/$id/placement/respond', data: <String, dynamic>{
      'accept': accept,
      if (note != null && note.isNotEmpty) 'note': note,
    });
    return ApplicationDetail.fromJson(asJson(json));
  }

  Future<List<CertificateRef>> certificates() async {
    final json = asJson(await _api.get('/certificates'));
    return asJsonList(json['items']).map(CertificateRef.fromJson).toList();
  }
}

final internshipsApiProvider = Provider<InternshipsApi>((ref) => InternshipsApi(ref.watch(apiClientProvider)));

final internshipDetailProvider = FutureProvider.autoDispose.family<Internship, String>((ref, id) {
  ref.watch(localeControllerProvider);
  ref.watch(applicationsRevision);
  return ref.watch(internshipsApiProvider).detail(id);
});

final myApplicationsProvider = FutureProvider.autoDispose<List<ApplicationSummary>>((ref) {
  ref.watch(localeControllerProvider);
  ref.watch(applicationsRevision);
  return ref.watch(internshipsApiProvider).applications();
});

final applicationDetailProvider = FutureProvider.autoDispose.family<ApplicationDetail, String>((ref, id) {
  ref.watch(localeControllerProvider);
  ref.watch(applicationsRevision);
  return ref.watch(internshipsApiProvider).application(id);
});

final certificatesProvider = FutureProvider.autoDispose<List<CertificateRef>>((ref) {
  ref.watch(localeControllerProvider);
  ref.watch(applicationsRevision);
  return ref.watch(internshipsApiProvider).certificates();
});
