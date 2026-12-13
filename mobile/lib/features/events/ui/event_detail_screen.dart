import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/events_api.dart';
import 'event_card.dart';

class EventDetailScreen extends ConsumerWidget {
  const EventDetailScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.event, bordered: true),
      body: AsyncBody<PublicEvent>(
        value: ref.watch(eventDetailProvider(id)),
        onRetry: () => ref.invalidate(eventDetailProvider(id)),
        builder: (e) => _Body(event: e),
      ),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.event});

  final PublicEvent event;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final e = event;
    final ends = e.endsAt;
    final locality = e.localityName;
    final capacity = e.capacity;

    final time = ends == null
        ? fmtTime(e.startsAt, lang)
        : sameIstDay(e.startsAt, ends)
            ? '${fmtTime(e.startsAt, lang)} – ${fmtTime(ends, lang)}'
            : '${fmtTime(e.startsAt, lang)} – ${fmtDateTime(ends, lang)}';

    return ListView(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
      children: [
        Row(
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
                  Text(e.title, style: theme.titleLarge),
                ],
              ),
            ),
          ],
        ),
        if (e.isCancelled) ...[
          const SizedBox(height: Space.lg),
          NoteBox(icon: Icons.event_busy_outlined, child: Text(s.eventCancelledNote)),
        ],
        const SizedBox(height: Space.lg),
        InfoRow(label: s.date, value: fmtLongDay(e.startsAt, lang), icon: Icons.calendar_today_outlined),
        InfoRow(label: s.time, value: time, icon: Icons.schedule),
        InfoRow(
          label: s.venue,
          value: locality == null || locality.isEmpty ? e.venue : '${e.venue}\n$locality',
          icon: Icons.place_outlined,
        ),
        if (capacity != null)
          InfoRow(
            label: s.seats,
            value: s.seatsTaken(e.registeredCount, capacity),
            icon: Icons.people_outline,
          ),
        if (e.description.isNotEmpty)
          TextBlock(
            title: s.aboutEvent,
            child: Text(e.description, style: theme.bodyMedium?.copyWith(height: 1.55)),
          ),
        const SizedBox(height: Space.x3),
        _Registration(event: e),
      ],
    );
  }
}

class _Registration extends ConsumerStatefulWidget {
  const _Registration({required this.event});

  final PublicEvent event;

  @override
  ConsumerState<_Registration> createState() => _RegistrationState();
}

class _RegistrationState extends ConsumerState<_Registration> {
  int _attendees = 1;
  bool _busy = false;

  int get _max {
    final left = widget.event.seatsLeft;
    if (left == null) return 10;
    return left < 10 ? (left < 1 ? 1 : left) : 10;
  }

  Future<void> _register() async {
    final s = S.of(context);
    setState(() => _busy = true);
    try {
      await ref.read(eventsApiProvider).register(widget.event.id, _attendees);
      if (!mounted) return;
      showSnack(context, s.registeredForEvent);
      ref.read(eventsRevision.notifier).bump();
      // Keep the buttons disabled until the detail shows the new state.
      try {
        await ref.read(eventDetailProvider(widget.event.id).future);
      } catch (_) {
        // The screen shows its own error if the reload fails.
      }
    } catch (e) {
      if (!mounted) return;
      showSnack(context, s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _cancel() async {
    final s = S.of(context);
    final ok = await confirmAction(
      context,
      title: s.cancelRegistrationTitle,
      message: s.cancelRegistrationBody,
      confirmLabel: s.cancelRegistration,
      destructive: true,
    );
    if (!ok || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(eventsApiProvider).cancel(widget.event.id);
      if (!mounted) return;
      showSnack(context, s.registrationCancelled);
      ref.read(eventsRevision.notifier).bump();
      // Keep the buttons disabled until the detail shows the new state.
      try {
        await ref.read(eventDetailProvider(widget.event.id).future);
      } catch (_) {
        // The screen shows its own error if the reload fails.
      }
    } catch (e) {
      if (!mounted) return;
      showSnack(context, s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final e = widget.event;
    final mine = e.myRegistration;

    if (mine != null && mine.active) {
      return Panel(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: StatusLabel(
                    tone: registrationTone(mine.status),
                    label: s.registrationStatus(mine.status),
                    strong: true,
                  ),
                ),
                Text(s.peopleCount(mine.attendees), style: theme.bodySmall),
              ],
            ),
            if (!e.isPast && !e.isCancelled && mine.status == 'REGISTERED') ...[
              const SizedBox(height: Space.sm),
              Text(s.registeredHint, style: theme.bodySmall),
              const SizedBox(height: Space.lg),
              SecondaryButton(label: s.cancelRegistration, busy: _busy, onPressed: _cancel),
            ],
          ],
        ),
      );
    }

    if (!e.registrationOpen) {
      final String reason;
      if (e.isCancelled) {
        reason = s.eventCancelled;
      } else if (e.isPast) {
        reason = s.eventOver;
      } else if (e.seatsLeft == 0) {
        reason = s.eventFull;
      } else {
        reason = s.registrationClosed;
      }
      return NoteBox(icon: Icons.event_busy_outlined, child: Text(reason));
    }

    final max = _max;
    if (_attendees > max) _attendees = max;
    return Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(s.registerForEvent, style: theme.titleSmall),
          const SizedBox(height: Space.xs),
          Text(s.registerForEventHint, style: theme.bodySmall),
          const SizedBox(height: Space.lg),
          Row(
            children: [
              Expanded(child: Text(s.howManyPeople, style: theme.bodyMedium)),
              _Stepper(
                value: _attendees,
                min: 1,
                max: max,
                onChanged: _busy ? null : (v) => setState(() => _attendees = v),
              ),
            ],
          ),
          const SizedBox(height: Space.lg),
          BusyButton(label: s.register, busy: _busy, onPressed: _register),
        ],
      ),
    );
  }
}

class _Stepper extends StatelessWidget {
  const _Stepper({required this.value, required this.min, required this.max, required this.onChanged});

  final int value;
  final int min;
  final int max;
  final ValueChanged<int>? onChanged;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final change = onChanged;
    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: AppColors.outlineStrong),
        borderRadius: BorderRadius.circular(Radii.control),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            tooltip: s.fewer,
            onPressed: change == null || value <= min ? null : () => change(value - 1),
            icon: const Icon(Icons.remove, size: 18),
          ),
          SizedBox(
            width: 28,
            child: Text(
              '$value',
              textAlign: TextAlign.center,
              style: AppType.mono(size: 16, weight: FontWeight.w500, color: AppColors.text),
            ),
          ),
          IconButton(
            tooltip: s.more,
            onPressed: change == null || value >= max ? null : () => change(value + 1),
            icon: const Icon(Icons.add, size: 18),
          ),
        ],
      ),
    );
  }
}
