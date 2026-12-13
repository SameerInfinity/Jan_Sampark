import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/auth/app_user.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/brand.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';
import '../../announcements/data/announcements_api.dart';
import '../../announcements/ui/announcement_card.dart';
import '../../events/data/events_api.dart';
import '../../events/ui/event_card.dart';
import '../../notifications/data/notifications_api.dart';
import '../data/home_providers.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  Future<void> _refresh(WidgetRef ref) async {
    ref.invalidate(meSummaryProvider);
    ref.invalidate(latestAnnouncementsProvider);
    ref.invalidate(upcomingEventsProvider);
    ref.invalidate(unreadCountProvider);
    try {
      await ref.read(meSummaryProvider.future);
    } catch (_) {
      // The tiles show their own error state.
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final user = ref.watch(currentUserProvider);
    final unread = ref.watch(unreadCountProvider).valueOrNull ?? 0;
    final announcements = ref.watch(latestAnnouncementsProvider);
    final events = ref.watch(upcomingEventsProvider);

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => _refresh(ref),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.x5),
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(fmtLongDay(DateTime.now(), lang), style: theme.bodySmall),
                        const SizedBox(height: 2),
                        Text(s.greeting(user?.firstName ?? ''), style: theme.headlineSmall),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: s.notifications,
                    onPressed: () => context.push('/notifications'),
                    icon: Badge(
                      isLabelVisible: unread > 0,
                      backgroundColor: AppColors.danger,
                      label: Text(unread > 99 ? '99+' : '$unread'),
                      child: const Icon(Icons.notifications_none, size: 22, color: AppColors.text),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: Space.xl),
              const _ReportCard(),
              const SizedBox(height: Space.xl),
              _SummaryTiles(user: user),
              const SizedBox(height: Space.xl),
              const _QuickActions(),
              const SizedBox(height: Space.lg),
              SectionHeader(
                title: s.latestAnnouncements,
                actionLabel: s.seeAll,
                onAction: () => context.go('/updates'),
              ),
              announcements.when(
                skipLoadingOnReload: true,
                loading: () => const LoadingView(padding: EdgeInsets.all(Space.xl)),
                error: (e, _) => ErrorView(error: e, compact: true, onRetry: () => ref.invalidate(latestAnnouncementsProvider)),
                data: (items) => items.isEmpty
                    ? Text(s.noAnnouncements, style: theme.bodySmall)
                    : Column(
                        children: [
                          for (final a in items)
                            Padding(
                              padding: const EdgeInsets.only(bottom: Space.sm),
                              child: AnnouncementCard(announcement: a, compact: true),
                            ),
                        ],
                      ),
              ),
              const SizedBox(height: Space.md),
              SectionHeader(
                title: s.upcomingEvents,
                actionLabel: s.seeAll,
                onAction: () => context.go('/updates'),
              ),
              events.when(
                skipLoadingOnReload: true,
                loading: () => const LoadingView(padding: EdgeInsets.all(Space.xl)),
                error: (e, _) => ErrorView(error: e, compact: true, onRetry: () => ref.invalidate(upcomingEventsProvider)),
                data: (items) => items.isEmpty
                    ? Text(s.noUpcomingEvents, style: theme.bodySmall)
                    : Column(
                        children: [
                          for (final e in items)
                            Padding(
                              padding: const EdgeInsets.only(bottom: Space.sm),
                              child: EventCard(event: e),
                            ),
                        ],
                      ),
              ),
              const SizedBox(height: Space.x3),
              const DeveloperCredit(),
            ],
          ),
        ),
      ),
    );
  }
}

/// The main job of the app, first on the page.
class _ReportCard extends StatelessWidget {
  const _ReportCard();

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return Panel(
      padding: const EdgeInsets.all(Space.xl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(s.reportTitle, style: theme.titleMedium),
          const SizedBox(height: Space.xs),
          Text(s.reportBody, style: theme.bodySmall?.copyWith(color: AppColors.text2)),
          const SizedBox(height: Space.lg),
          FilledButton.icon(
            onPressed: () => context.push('/complaints/new'),
            icon: const Icon(Icons.add, size: 20),
            label: Text(s.fileComplaint),
          ),
          const SizedBox(height: Space.xs),
          TextButton(
            onPressed: () => context.push('/complaints/track'),
            child: Text(s.trackByDocket),
          ),
        ],
      ),
    );
  }
}

class _SummaryTiles extends ConsumerWidget {
  const _SummaryTiles({required this.user});

  final AppUser? user;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final summary = ref.watch(meSummaryProvider);
    return summary.when(
      skipLoadingOnReload: true,
      loading: () => const SizedBox(height: 84, child: LoadingView(padding: EdgeInsets.zero)),
      error: (e, _) => ErrorView(error: e, compact: true, onRetry: () => ref.invalidate(meSummaryProvider)),
      data: (m) {
        final tiles = <Widget>[
          _Tile(value: m.openComplaints, label: s.openComplaints, onTap: () => context.go('/grievances')),
          _Tile(value: m.resolvedComplaints, label: s.resolvedComplaints, onTap: () => context.go('/grievances')),
          _Tile(value: m.upcomingAppointments, label: s.activeAppointments, onTap: () => context.push('/appointments')),
          if (user?.isStudent ?? false)
            _Tile(value: m.activeApplications, label: s.activeApplications, onTap: () => context.push('/applications'))
          else
            _Tile(value: m.upcomingEvents, label: s.eventsRegistered, onTap: () => context.push('/events/mine')),
        ];
        // Equal heights even when one label wraps to two lines.
        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < tiles.length; i++) ...[
                if (i > 0) const SizedBox(width: Space.sm),
                Expanded(child: tiles[i]),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile({required this.value, required this.label, required this.onTap});

  final int value;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Panel(
      padding: const EdgeInsets.fromLTRB(Space.md, Space.md, Space.sm, Space.md),
      radius: Radii.control,
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '$value',
            style: AppType.mono(size: 24, weight: FontWeight.w500, color: value > 0 ? AppColors.text : AppColors.text3),
          ),
          const SizedBox(height: 2),
          Text(label, style: theme.labelSmall, maxLines: 2, overflow: TextOverflow.ellipsis),
        ],
      ),
    );
  }
}

class _QuickActions extends StatelessWidget {
  const _QuickActions();

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final actions = <(IconData, String, String)>[
      (Icons.event_note_outlined, s.bookAppointment, '/appointments/new'),
      (Icons.account_balance_outlined, s.schemes, '/schemes'),
      (Icons.work_outline, s.internships, '/internships'),
      (Icons.event_outlined, s.myRegistrations, '/events/mine'),
      (Icons.event_available_outlined, s.appointments, '/appointments'),
      (Icons.info_outline, s.contactOffice, '/about'),
    ];
    return GridView.count(
      crossAxisCount: 3,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      mainAxisSpacing: Space.sm,
      crossAxisSpacing: Space.sm,
      childAspectRatio: 1.05,
      children: [
        for (final a in actions) _Action(icon: a.$1, label: a.$2, onTap: () => context.push(a.$3)),
      ],
    );
  }
}

class _Action extends StatelessWidget {
  const _Action({required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Panel(
      radius: Radii.control,
      padding: const EdgeInsets.all(Space.md),
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Icon(icon, size: 20, color: AppColors.accent),
          Text(label, style: theme.labelMedium?.copyWith(color: AppColors.text), maxLines: 2, overflow: TextOverflow.ellipsis),
        ],
      ),
    );
  }
}
