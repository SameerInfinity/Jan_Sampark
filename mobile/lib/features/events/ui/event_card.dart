import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_lang.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/status_label.dart';
import '../data/events_api.dart';

/// An event in a list: a calendar block on the left, the particulars on the
/// right.
class EventCard extends ConsumerWidget {
  const EventCard({super.key, required this.event});

  final PublicEvent event;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final e = event;
    final mine = e.myRegistration;
    final seats = e.seatsLeft;

    Widget? status;
    if (e.isCancelled) {
      status = StatusLabel(tone: Tone.closed, label: s.eventCancelled);
    } else if (mine != null && mine.active) {
      status = StatusLabel(tone: registrationTone(mine.status), label: s.registrationStatus(mine.status));
    } else if (!e.isPast && seats != null && seats <= 10) {
      status = Text(seats == 0 ? s.eventFull : s.seatsLeft(seats), style: theme.bodySmall?.copyWith(color: AppColors.warning));
    }

    return Panel(
      onTap: () => context.push('/events/${e.id}'),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          DateBlock(date: e.startsAt, lang: lang, muted: e.isPast || e.isCancelled),
          const SizedBox(width: Space.lg),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(s.eventType(e.type), style: theme.labelMedium?.copyWith(color: AppColors.text2)),
                const SizedBox(height: Space.xs),
                Text(e.title, style: theme.titleSmall, maxLines: 2, overflow: TextOverflow.ellipsis),
                const SizedBox(height: Space.xs),
                Text(
                  '${fmtTime(e.startsAt, lang)} · ${e.venue}',
                  style: theme.bodySmall,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                if (status != null) ...[const SizedBox(height: Space.sm), status],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Day and month, stacked, like a desk calendar leaf.
class DateBlock extends StatelessWidget {
  const DateBlock({super.key, required this.date, required this.lang, this.muted = false});

  final DateTime date;
  final AppLang lang;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Container(
      width: 52,
      padding: const EdgeInsets.symmetric(vertical: Space.sm),
      decoration: BoxDecoration(
        color: muted ? AppColors.raised : AppColors.accentWash,
        borderRadius: BorderRadius.circular(Radii.control),
      ),
      child: Column(
        children: [
          Text(
            fmtMonthShort(date, lang),
            style: theme.labelSmall?.copyWith(color: muted ? AppColors.text3 : AppColors.accent),
            maxLines: 1,
            overflow: TextOverflow.clip,
          ),
          Text(
            fmtDayNumber(date, lang),
            style: AppType.mono(size: 22, weight: FontWeight.w500, color: muted ? AppColors.text2 : AppColors.accent),
          ),
        ],
      ),
    );
  }
}
