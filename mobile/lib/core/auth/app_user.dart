import '../utils/json.dart';

/// The signed-in citizen or student, as `GET /me` returns it
/// (`users/user.serializer.ts → serializeUser`).
class AppUser {
  const AppUser({
    required this.raw,
    required this.id,
    required this.role,
    required this.name,
    required this.phone,
    required this.email,
    required this.language,
    required this.createdAt,
    required this.citizenProfile,
    required this.studentProfile,
  });

  factory AppUser.fromJson(Json json) {
    final citizen = json['citizenProfile'];
    final student = json['studentProfile'];
    return AppUser(
      raw: json,
      id: str(json['id']),
      role: str(json['role'], 'CITIZEN'),
      name: str(json['name']),
      phone: strOrNull(json['phone']),
      email: strOrNull(json['email']),
      language: str(json['language'], 'EN'),
      createdAt: dateOrNull(json['createdAt']),
      citizenProfile: citizen is Map ? CitizenProfile.fromJson(asJson(citizen)) : null,
      studentProfile: student is Map ? StudentProfile.fromJson(asJson(student)) : null,
    );
  }

  /// The JSON this user was read from, kept for the on-device cache.
  final Json raw;

  final String id;

  /// CITIZEN or STUDENT. Office roles cannot sign in to the app.
  final String role;
  final String name;

  /// Normalised as 91XXXXXXXXXX.
  final String? phone;
  final String? email;

  /// EN, HI or MR.
  final String language;
  final DateTime? createdAt;
  final CitizenProfile? citizenProfile;
  final StudentProfile? studentProfile;

  bool get isStudent => role == 'STUDENT';

  String? get localityId => citizenProfile?.locality.id;

  String get firstName {
    final parts = name.trim().split(RegExp(r'\s+'));
    return parts.isEmpty ? name : parts.first;
  }
}

class LocalityRef {
  const LocalityRef({required this.id, required this.type, required this.name, this.constituencyName});

  factory LocalityRef.fromJson(Json json) => LocalityRef(
        id: str(json['id']),
        type: str(json['type'], 'VILLAGE'),
        name: str(json['name']),
        constituencyName: strOrNull(asJson(json['constituency'])['name']),
      );

  final String id;

  /// VILLAGE or WARD.
  final String type;
  final String name;
  final String? constituencyName;
}

class CitizenProfile {
  const CitizenProfile({
    required this.address,
    required this.pincode,
    required this.gender,
    required this.dateOfBirth,
    required this.alternatePhone,
    required this.locality,
  });

  factory CitizenProfile.fromJson(Json json) => CitizenProfile(
        address: str(json['address']),
        pincode: strOrNull(json['pincode']),
        gender: strOrNull(json['gender']),
        dateOfBirth: dateOrNull(json['dateOfBirth']),
        alternatePhone: strOrNull(json['alternatePhone']),
        locality: LocalityRef.fromJson(asJson(json['locality'])),
      );

  final String address;
  final String? pincode;

  /// MALE, FEMALE, OTHER or UNDISCLOSED.
  final String? gender;
  final DateTime? dateOfBirth;
  final String? alternatePhone;
  final LocalityRef locality;
}

class ResumeRef {
  const ResumeRef({required this.id, required this.originalName, required this.sizeBytes, required this.createdAt});

  factory ResumeRef.fromJson(Json json) => ResumeRef(
        id: str(json['id']),
        originalName: str(json['originalName'], 'resume.pdf'),
        sizeBytes: intOf(json['sizeBytes']),
        createdAt: dateOrNull(json['createdAt']),
      );

  final String id;
  final String originalName;
  final int sizeBytes;
  final DateTime? createdAt;
}

class StudentProfile {
  const StudentProfile({
    required this.email,
    required this.institution,
    required this.course,
    required this.qualification,
    required this.yearOfStudy,
    required this.graduationYear,
    required this.technicalSkills,
    required this.softSkills,
    required this.interests,
    required this.bio,
    required this.linkedinUrl,
    required this.portfolioUrl,
    required this.resume,
  });

  factory StudentProfile.fromJson(Json json) {
    final resume = json['resume'];
    return StudentProfile(
      email: str(json['email']),
      institution: str(json['institution']),
      course: str(json['course']),
      qualification: str(json['qualification']),
      yearOfStudy: intOf(json['yearOfStudy'], 1),
      graduationYear: intOrNull(json['graduationYear']),
      technicalSkills: strList(json['technicalSkills']),
      softSkills: strList(json['softSkills']),
      interests: strList(json['interests']),
      bio: strOrNull(json['bio']),
      linkedinUrl: strOrNull(json['linkedinUrl']),
      portfolioUrl: strOrNull(json['portfolioUrl']),
      resume: resume is Map ? ResumeRef.fromJson(asJson(resume)) : null,
    );
  }

  final String email;
  final String institution;
  final String course;
  final String qualification;
  final int yearOfStudy;
  final int? graduationYear;
  final List<String> technicalSkills;
  final List<String> softSkills;
  final List<String> interests;
  final String? bio;
  final String? linkedinUrl;
  final String? portfolioUrl;
  final ResumeRef? resume;
}

/// Counts for the home screen, from `GET /me/summary`.
class MeSummary {
  const MeSummary({
    required this.openComplaints,
    required this.resolvedComplaints,
    required this.activeApplications,
    required this.upcomingAppointments,
    required this.upcomingEvents,
    required this.unreadNotifications,
  });

  factory MeSummary.fromJson(Json json) => MeSummary(
        openComplaints: intOf(json['openComplaints']),
        resolvedComplaints: intOf(json['resolvedComplaints']),
        activeApplications: intOf(json['activeApplications']),
        upcomingAppointments: intOf(json['upcomingAppointments']),
        upcomingEvents: intOf(json['upcomingEvents']),
        unreadNotifications: intOf(json['unreadNotifications']),
      );

  final int openComplaints;
  final int resolvedComplaints;
  final int activeApplications;
  final int upcomingAppointments;
  final int upcomingEvents;
  final int unreadNotifications;
}
