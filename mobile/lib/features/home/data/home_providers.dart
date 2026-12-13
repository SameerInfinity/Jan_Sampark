import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/account_api.dart';
import '../../../core/auth/app_user.dart';
import '../../../core/utils/revision.dart';

/// Counts for the home screen. Reloads when any of the user's records change.
final meSummaryProvider = FutureProvider.autoDispose<MeSummary>((ref) {
  ref.watch(complaintsRevision);
  ref.watch(appointmentsRevision);
  ref.watch(applicationsRevision);
  ref.watch(eventsRevision);
  ref.watch(notificationsRevision);
  return ref.watch(meApiProvider).summary();
});
