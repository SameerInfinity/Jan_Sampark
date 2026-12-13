import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/revision.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/appointments_api.dart';
import 'appointments_screen.dart';

class AppointmentDetailScreen extends ConsumerWidget {
  const AppointmentDetailScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.appointment, bordered: true),
      body: AsyncBody<Appointment>(
        value: ref.watch(appointmentDetailProvider(id)),
        onRetry: () => ref.invalidate(appointmentDetailProvider(id)),
        builder: (a) => _Body(appointment: a),
      ),
    );
  }
}

class _Body extends ConsumerStatefulWidget {
  const _Body({required this.appointment});

  final Appointment appointment;

  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> {
  bool _busy = false;

  Future<void> _cancel() async {
    final s = S.of(context);
    final ok = await confirmAction(
      context,
      title: s.cancelAppointmentTitle,
      message: s.cancelAppointmentBody,
      confirmLabel: s.cancelAppointment,
      destructive: true,
    );
    if (!ok || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(appointmentsApiProvider).cancel(widget.appointment.id);
      if (!mounted) return;
      showSnack(context, s.appointmentCancelled);
      ref.read(appointmentsRevision.notifier).bump();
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
    final lang = ref.watch(localeControllerProvider);
    final a = widget.appointment;
    final where = a.where;
    final note = a.officeNote;
    final related = a.relatedComplaint;

    return ListView(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
      children: [
        ReceiptStub(
          label: s.appointmentNumber,
          number: a.referenceNo,
          copyHint: s.copied,
          status: StatusLabel(tone: appointmentTone(a.status), label: s.appointmentStatus(a.status), strong: true),
          rows: [
            (s.reasonForVisit, a.reasonLabel.isEmpty ? s.appointmentReason(a.reason) : a.reasonLabel),
            (s.when, appointmentWhen(a, s, lang)),
            if (where != null && where.isNotEmpty) (s.place, where),
            (s.people, '${a.peopleCount}'),
            (s.requestedOn, fmtDate(a.createdAt, lang)),
          ],
        ),
        const SizedBox(height: Space.lg),
        Text(s.appointmentStatusHelp(a.status), style: theme.bodySmall?.copyWith(color: AppColors.text2)),
        if (note != null && note.isNotEmpty) ...[
          const SizedBox(height: Space.xl),
          Panel(
            color: AppColors.raised,
            borderColor: AppColors.raised,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(s.noteFromOffice, style: theme.titleSmall),
                const SizedBox(height: Space.sm),
                Text(note, style: theme.bodyMedium),
              ],
            ),
          ),
        ],
        TextBlock(
          title: s.purposeOfVisit,
          child: Text(a.purpose, style: theme.bodyMedium?.copyWith(height: 1.55)),
        ),
        if (related != null) ...[
          const SizedBox(height: Space.xxl),
          Text(s.relatedComplaint, style: theme.titleSmall),
          const SizedBox(height: Space.sm),
          Panel(
            onTap: () => context.push('/complaints/${related.id}'),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      DocketText(related.trackingId),
                      const SizedBox(height: Space.xs),
                      Text(related.title, style: theme.bodyMedium, maxLines: 2, overflow: TextOverflow.ellipsis),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right, size: 20, color: AppColors.text3),
              ],
            ),
          ),
        ],
        if (a.canCancel) ...[
          const SizedBox(height: Space.x3),
          SecondaryButton(label: s.cancelAppointment, busy: _busy, onPressed: _cancel),
        ],
      ],
    );
  }
}
