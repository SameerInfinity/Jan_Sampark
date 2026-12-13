import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/providers.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/utils/json.dart';

class OfficeInfo {
  const OfficeInfo({
    required this.mlaName,
    required this.officeName,
    required this.constituencyName,
    required this.district,
    required this.officeAddress,
    required this.helpline,
    required this.email,
    required this.officeHours,
    required this.whatsapp,
    required this.website,
  });

  factory OfficeInfo.fromJson(Json json) => OfficeInfo(
        mlaName: str(json['mlaName']),
        officeName: str(json['officeName']),
        constituencyName: str(json['constituencyName']),
        district: str(json['district']),
        officeAddress: str(json['officeAddress']),
        helpline: str(json['helpline']),
        email: str(json['email']),
        officeHours: str(json['officeHours']),
        whatsapp: str(json['whatsapp']),
        website: str(json['website']),
      );

  final String mlaName;
  final String officeName;
  final String constituencyName;
  final String district;
  final String officeAddress;
  final String helpline;
  final String email;
  final String officeHours;
  final String whatsapp;
  final String website;
}

/// `GET /public/config`.
class PublicConfig {
  const PublicConfig({
    required this.appName,
    required this.developedBy,
    required this.office,
    required this.consentVersion,
    required this.schemeDisclaimer,
    required this.maxAttachments,
    required this.maxUploadMb,
  });

  factory PublicConfig.fromJson(Json json) {
    final limits = asJson(json['limits']);
    return PublicConfig(
      appName: str(json['appName'], 'Jan Sampark'),
      developedBy: str(json['developedBy'], 'NKSKILLEDGE Private Limited'),
      office: OfficeInfo.fromJson(asJson(json['office'])),
      consentVersion: str(json['consentVersion']),
      schemeDisclaimer: str(json['schemeDisclaimer']),
      maxAttachments: intOf(limits['maxAttachments'], 5),
      maxUploadMb: intOf(limits['maxUploadMb'], 10),
    );
  }

  final String appName;
  final String developedBy;
  final OfficeInfo office;
  final String consentVersion;

  /// Already in the request language.
  final String schemeDisclaimer;
  final int maxAttachments;
  final int maxUploadMb;
}

/// A village or ward, `GET /public/localities`.
class Locality {
  const Locality({required this.id, required this.type, required this.name, required this.nameEn, required this.code});

  factory Locality.fromJson(Json json) => Locality(
        id: str(json['id']),
        type: str(json['type'], 'VILLAGE'),
        name: str(json['name']),
        nameEn: str(json['nameEn'], str(json['name'])),
        code: str(json['code']),
      );

  final String id;

  /// VILLAGE or WARD.
  final String type;

  /// In the request language.
  final String name;
  final String nameEn;
  final String code;

  bool get isWard => type == 'WARD';
}

/// `GET /public/complaint-categories`.
class ComplaintCategory {
  const ComplaintCategory({
    required this.id,
    required this.slug,
    required this.name,
    required this.description,
    required this.icon,
    required this.slaDays,
  });

  factory ComplaintCategory.fromJson(Json json) => ComplaintCategory(
        id: str(json['id']),
        slug: str(json['slug']),
        name: str(json['name']),
        description: strOrNull(json['description']),
        icon: strOrNull(json['icon']),
        slaDays: intOf(json['slaDays'], 7),
      );

  final String id;
  final String slug;
  final String name;
  final String? description;

  /// A lucide icon name, mapped with `categoryIcon`.
  final String? icon;
  final int slaDays;
}

class PublicApi {
  PublicApi(this._api);

  final ApiClient _api;

  Future<PublicConfig> config() async => PublicConfig.fromJson(asJson(await _api.get('/public/config', auth: false)));

  Future<List<Locality>> localities() async {
    final data = await _api.get('/public/localities', auth: false);
    return asJsonList(data).map(Locality.fromJson).toList();
  }

  Future<List<ComplaintCategory>> categories() async {
    final data = await _api.get('/public/complaint-categories', auth: false);
    return asJsonList(data).map(ComplaintCategory.fromJson).toList();
  }
}

final publicApiProvider = Provider<PublicApi>((ref) => PublicApi(ref.watch(apiClientProvider)));

// Kept for the session (not auto-disposed) and refetched when the language
// changes, because names come back localized.

final configProvider = FutureProvider<PublicConfig>((ref) {
  ref.watch(localeControllerProvider);
  return ref.watch(publicApiProvider).config();
});

final localitiesProvider = FutureProvider<List<Locality>>((ref) {
  ref.watch(localeControllerProvider);
  return ref.watch(publicApiProvider).localities();
});

final categoriesProvider = FutureProvider<List<ComplaintCategory>>((ref) {
  ref.watch(localeControllerProvider);
  return ref.watch(publicApiProvider).categories();
});
