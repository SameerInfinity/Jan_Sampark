import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/internships_api.dart';

/// The student's internship applications.
class ApplicationsScreen extends ConsumerWidget {
  const ApplicationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(
        context,
        title: s.myApplications,
        bordered: true,
        actions: [
          TextButton(onPressed: () => context.push('/certificates'), child: Text(s.certificates)),
          const SizedBox(width: Space.sm),
        ],
      ),
      body: AsyncBody<List<ApplicationSummary>>(
        value: ref.watch(myApplicationsProvider),
        onRetry: () => ref.invalidate(myApplicationsProvider),
        builder: (items) => RefreshIndicator(
          onRefresh: () {
            ref.invalidate(myApplicationsProvider);
            return ref.read(myApplicationsProvider.future);
          },
          child: items.isEmpty
              ? ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    EmptyView(
                      icon: Icons.work_outline,
                      title: s.noApplications,
                      message: s.noApplicationsHint,
                      actionLabel: s.browseInternships,
                      onAction: () => context.push('/internships'),
                    ),
                  ],
                )
              : ListView.separated(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.x5),
                  itemCount: items.length,
                  separatorBuilder: (context, index) => const SizedBox(height: Space.sm),
                  itemBuilder: (context, index) => _ApplicationCard(application: items[index]),
                ),
        ),
      ),
    );
  }
}

class _ApplicationCard extends ConsumerWidget {
  const _ApplicationCard({required this.application});

  final ApplicationSummary application;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final a = application;
    final placement = a.placementStatus;
    return Panel(
      onTap: () => context.push('/applications/${a.id}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: DocketText(a.referenceNo)),
              StatusLabel(tone: applicationTone(a.status), label: s.applicationStatus(a.status)),
            ],
          ),
          const SizedBox(height: Space.sm),
          Text(a.internship.title, style: theme.titleSmall),
          const SizedBox(height: 2),
          Text('${a.internship.department} · ${s.appliedOn(fmtDate(a.createdAt, lang))}', style: theme.bodySmall),
          if (placement == 'OFFERED') ...[
            const SizedBox(height: Space.md),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: Space.md, vertical: Space.sm),
              decoration: BoxDecoration(color: AppColors.accentWash, borderRadius: BorderRadius.circular(Radii.tag)),
              child: Row(
                children: [
                  const Icon(Icons.mark_email_unread_outlined, size: 16, color: AppColors.accent),
                  const SizedBox(width: Space.sm),
                  Expanded(child: Text(s.offerWaiting, style: theme.bodySmall?.copyWith(color: AppColors.accent))),
                ],
              ),
            ),
          ] else if (placement != null) ...[
            const SizedBox(height: Space.sm),
            Text(s.placementLine(s.placementStatus(placement)), style: theme.bodySmall?.copyWith(color: AppColors.text2)),
          ],
          if (a.hasCertificate) ...[
            const SizedBox(height: Space.sm),
            Row(
              children: [
                const Icon(Icons.workspace_premium_outlined, size: 16, color: AppColors.positive),
                const SizedBox(width: Space.xs),
                Text(s.certificateIssued, style: theme.bodySmall?.copyWith(color: AppColors.positive)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
