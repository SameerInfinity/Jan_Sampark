import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/internships_api.dart';
import 'internships_screen.dart';

class InternshipDetailScreen extends ConsumerWidget {
  const InternshipDetailScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final value = ref.watch(internshipDetailProvider(id));
    return Scaffold(
      appBar: buildAppBar(context, title: s.internship, bordered: true),
      body: AsyncBody<Internship>(
        value: value,
        onRetry: () => ref.invalidate(internshipDetailProvider(id)),
        builder: (i) => _Body(internship: i),
      ),
      bottomNavigationBar: value.valueOrNull == null ? null : _ActionBar(internship: value.valueOrNull!),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.internship});

  final Internship internship;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final i = internship;
    final stipend = i.stipend;
    final start = i.startDate;
    final deadline = i.applicationDeadline;
    final applied = i.myApplicationStatus;

    return ListView(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
      children: [
        Row(
          children: [
            Expanded(child: Text(i.code, style: AppType.mono(size: 13, color: AppColors.text3))),
            if (applied != null) StatusLabel(tone: applicationTone(applied), label: s.applicationStatus(applied)),
          ],
        ),
        const SizedBox(height: Space.sm),
        Text(i.title, style: theme.headlineSmall),
        const SizedBox(height: Space.xs),
        Text(i.department, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
        const SizedBox(height: Space.xl),
        Panel(
          padding: const EdgeInsets.symmetric(horizontal: Space.lg, vertical: Space.sm),
          child: Column(
            children: [
              InfoRow(label: s.workModeLabel, value: s.workMode(i.mode), icon: Icons.apartment_outlined),
              InfoRow(label: s.location, value: i.location, icon: Icons.place_outlined),
              InfoRow(label: s.duration, value: s.weeks(i.durationWeeks), icon: Icons.timelapse),
              InfoRow(
                label: s.stipend,
                value: i.isPaid && stipend != null ? s.perMonth(fmtRupees(stipend)) : s.unpaid,
                icon: Icons.payments_outlined,
              ),
              InfoRow(label: s.openings, value: '${i.openings}', icon: Icons.groups_outlined),
              if (start != null) InfoRow(label: s.startsOn, value: fmtDate(start, lang), icon: Icons.event_outlined),
              if (deadline != null)
                InfoRow(label: s.lastDateToApply, value: fmtDateTime(deadline, lang), icon: Icons.hourglass_bottom),
            ],
          ),
        ),
        if (i.description.isNotEmpty)
          TextBlock(
            title: s.aboutInternship,
            child: Text(i.description, style: theme.bodyMedium?.copyWith(height: 1.55)),
          ),
        if (i.responsibilities.isNotEmpty)
          TextBlock(title: s.whatYouWillDo, child: BulletList(items: i.responsibilities)),
        if (i.eligibility.isNotEmpty)
          TextBlock(title: s.whoCanApply, child: Text(i.eligibility, style: theme.bodyMedium?.copyWith(height: 1.55))),
        if (i.skillsRequired.isNotEmpty)
          TextBlock(
            title: s.skills,
            child: Wrap(
              spacing: Space.sm,
              runSpacing: Space.sm,
              children: [for (final skill in i.skillsRequired) FactTag(text: skill)],
            ),
          ),
      ],
    );
  }
}

/// The one action at the bottom: apply, view the application, or why not.
class _ActionBar extends ConsumerWidget {
  const _ActionBar({required this.internship});

  final Internship internship;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final user = ref.watch(currentUserProvider);
    final i = internship;
    final applicationId = i.myApplicationId;

    final Widget child;
    if (i.hasActiveApplication && applicationId != null) {
      child = SecondaryButton(
        label: s.viewApplication,
        onPressed: () => context.push('/applications/$applicationId'),
      );
    } else if (!i.isAcceptingApplications) {
      child = Text(s.applicationsClosed, style: theme.bodyMedium?.copyWith(color: AppColors.text2), textAlign: TextAlign.center);
    } else if (user == null || !user.isStudent) {
      child = Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(s.studentPromptBody, style: theme.bodySmall, textAlign: TextAlign.center),
          const SizedBox(height: Space.sm),
          BusyButton(label: s.addStudentProfile, onPressed: () => context.push('/profile/student')),
        ],
      );
    } else {
      child = BusyButton(label: s.applyNow, onPressed: () => context.push('/internships/${i.id}/apply'));
    }

    return DecoratedBox(
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(top: BorderSide(color: AppColors.outline)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.md, Space.page, Space.md),
          child: child,
        ),
      ),
    );
  }
}
