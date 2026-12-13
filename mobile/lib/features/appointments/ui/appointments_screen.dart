import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_lang.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/appointments_api.dart';

/// "When" for an appointment: the confirmed time, else the preferred day.
String appointmentWhen(Appointment a, S s, AppLang lang) {
  final at = a.when;
  if (at != null) return fmtDateTime(at, lang);
  final preferred = a.preferredDate;
  if (preferred == null) return '';
  return s.preferredDay(fmtCalendarDate(preferred, lang));
}

/// The user's appointment requests with the MLA office.
class AppointmentsScreen extends ConsumerWidget {
  const AppointmentsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.appointments, bordered: true),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.push('/appointments/new'),
        backgroundColor: AppColors.accent,
        foregroundColor: AppColors.white,
        elevation: 0,
        focusElevation: 0,
        hoverElevation: 0,
        highlightElevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control)),
        icon: const Icon(Icons.add, size: 20),
        label: Text(s.requestAppointment),
      ),
      body: AsyncBody<List<Appointment>>(
        value: ref.watch(myAppointmentsProvider),
        onRetry: () => ref.invalidate(myAppointmentsProvider),
        builder: (items) => RefreshIndicator(
          onRefresh: () {
            ref.invalidate(myAppointmentsProvider);
            return ref.read(myAppointmentsProvider.future);
          },
          child: items.isEmpty
              ? ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    EmptyView(
                      icon: Icons.event_note_outlined,
                      title: s.noAppointments,
                      message: s.noAppointmentsHint,
                    ),
                  ],
                )
              : ListView.separated(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, 96),
                  itemCount: items.length,
                  separatorBuilder: (context, index) => const SizedBox(height: Space.sm),
                  itemBuilder: (context, index) => AppointmentCard(appointment: items[index]),
                ),
        ),
      ),
    );
  }
}

class AppointmentCard extends ConsumerWidget {
  const AppointmentCard({super.key, required this.appointment});

  final Appointment appointment;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final a = appointment;
    final where = a.where;
    return Panel(
      onTap: () => context.push('/appointments/${a.id}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: DocketText(a.referenceNo)),
              StatusLabel(tone: appointmentTone(a.status), label: s.appointmentStatus(a.status)),
            ],
          ),
          const SizedBox(height: Space.sm),
          Text(a.reasonLabel.isEmpty ? s.appointmentReason(a.reason) : a.reasonLabel, style: theme.titleSmall),
          const SizedBox(height: Space.xs),
          Text(appointmentWhen(a, s, lang), style: theme.bodySmall?.copyWith(color: AppColors.text2)),
          if (where != null && where.isNotEmpty)
            Text(where, style: theme.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
        ],
      ),
    );
  }
}
