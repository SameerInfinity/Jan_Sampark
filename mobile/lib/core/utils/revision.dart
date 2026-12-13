import 'package:flutter_riverpod/flutter_riverpod.dart';

/// A counter that lists watch so they reload after a change made on another
/// screen (a new complaint, a cancelled appointment, a withdrawn application).
class Revision extends Notifier<int> {
  @override
  int build() => 0;

  void bump() => state = state + 1;
}

final complaintsRevision = NotifierProvider<Revision, int>(Revision.new);
final appointmentsRevision = NotifierProvider<Revision, int>(Revision.new);
final applicationsRevision = NotifierProvider<Revision, int>(Revision.new);
final eventsRevision = NotifierProvider<Revision, int>(Revision.new);
final notificationsRevision = NotifierProvider<Revision, int>(Revision.new);
