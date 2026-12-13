import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/paged_list.dart';
import '../../../core/widgets/pills.dart';
import '../../../core/widgets/segmented.dart';
import '../../../core/widgets/states.dart';
import '../../events/data/events_api.dart';
import '../../events/ui/event_card.dart';
import '../data/announcements_api.dart';
import 'announcement_card.dart';

enum _View { announcements, events }

/// The "Updates" tab: announcements from the office and public events.
class UpdatesTab extends ConsumerStatefulWidget {
  const UpdatesTab({super.key});

  @override
  ConsumerState<UpdatesTab> createState() => _UpdatesTabState();
}

class _UpdatesTabState extends ConsumerState<UpdatesTab> {
  _View _view = _View.announcements;
  String? _type;
  EventWhen _when = EventWhen.upcoming;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final lang = ref.watch(localeControllerProvider);
    final eventsRev = ref.watch(eventsRevision);

    final Widget list;
    if (_view == _View.announcements) {
      final api = ref.watch(announcementsApiProvider);
      final type = _type;
      list = PagedList<Announcement>(
        key: ValueKey<String>('a-$type-${lang.code}'),
        fetch: (page) => api.list(type: type, page: page),
        gap: Space.md,
        itemBuilder: (context, a) => AnnouncementCard(announcement: a),
        emptyBuilder: (context) => EmptyView(icon: Icons.campaign_outlined, title: s.noAnnouncements),
      );
    } else {
      final api = ref.watch(eventsApiProvider);
      final when = _when;
      list = PagedList<PublicEvent>(
        key: ValueKey<String>('e-${when.name}-$eventsRev-${lang.code}'),
        fetch: (page) => api.list(when: when, page: page),
        itemBuilder: (context, e) => EventCard(event: e),
        emptyBuilder: (context) => EmptyView(
          icon: Icons.event_outlined,
          title: when == EventWhen.upcoming ? s.noUpcomingEvents : s.noPastEvents,
        ),
      );
    }

    return Scaffold(
      appBar: buildAppBar(
        context,
        title: s.updates,
        automaticallyImplyLeading: false,
        actions: [
          if (_view == _View.events)
            TextButton(
              onPressed: () => context.push('/events/mine'),
              child: Text(s.myRegistrations),
            ),
          const SizedBox(width: Space.sm),
        ],
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.page, Space.xs, Space.page, 0),
            child: Segmented<_View>(
              segments: [(_View.announcements, s.announcements), (_View.events, s.events)],
              value: _view,
              onChanged: (v) => setState(() => _view = v),
            ),
          ),
          const SizedBox(height: Space.xs),
          if (_view == _View.announcements)
            PillRow(
              children: [
                FilterPill(label: s.filterAll, selected: _type == null, onTap: () => setState(() => _type = null)),
                for (final t in announcementTypes)
                  FilterPill(label: s.announcementType(t), selected: _type == t, onTap: () => setState(() => _type = t)),
              ],
            )
          else
            PillRow(
              children: [
                FilterPill(
                  label: s.upcoming,
                  selected: _when == EventWhen.upcoming,
                  onTap: () => setState(() => _when = EventWhen.upcoming),
                ),
                FilterPill(
                  label: s.past,
                  selected: _when == EventWhen.past,
                  onTap: () => setState(() => _when = EventWhen.past),
                ),
              ],
            ),
          Expanded(child: list),
        ],
      ),
    );
  }
}
