import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/states.dart';
import '../../../core/widgets/status_label.dart';
import '../data/complaints_api.dart';

/// The receipt after filing: the docket number, large, on a ticket stub.
class ComplaintSubmittedScreen extends ConsumerWidget {
  const ComplaintSubmittedScreen({super.key, required this.id, this.initial});

  final String id;
  final ComplaintDetail? initial;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final first = initial;
    final body = first != null
        ? _Receipt(complaint: first)
        : AsyncBody<ComplaintDetail>(
            value: ref.watch(complaintDetailProvider(id)),
            onRetry: () => ref.invalidate(complaintDetailProvider(id)),
            builder: (c) => _Receipt(complaint: c),
          );
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppColors.page,
        surfaceTintColor: AppColors.page,
        elevation: 0,
        scrolledUnderElevation: 0,
        automaticallyImplyLeading: false,
        actions: [
          IconButton(
            tooltip: S.of(context).close,
            onPressed: () => context.go('/home'),
            icon: const Icon(Icons.close, color: AppColors.text),
          ),
          const SizedBox(width: Space.xs),
        ],
      ),
      body: SafeArea(child: body),
    );
  }
}

class _Receipt extends ConsumerWidget {
  const _Receipt({required this.complaint});

  final ComplaintDetail complaint;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final c = complaint.summary;
    final due = c.dueAt;

    return ListView(
      padding: const EdgeInsets.fromLTRB(Space.page, 0, Space.page, Space.x5),
      children: [
        Row(
          children: [
            const Icon(Icons.check_circle_outline, size: 20, color: AppColors.positive),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Text(s.complaintRegistered, style: theme.titleSmall?.copyWith(color: AppColors.positive)),
            ),
          ],
        ),
        const SizedBox(height: Space.md),
        Text(s.keepDocketTitle, style: theme.headlineSmall),
        const SizedBox(height: Space.sm),
        Text(s.keepDocketBody, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
        const SizedBox(height: Space.xxl),
        ReceiptStub(
          large: true,
          label: s.docketNumber,
          number: c.trackingId,
          copyHint: s.copied,
          status: StatusLabel(tone: complaintTone(c.status), label: s.complaintStatus(c.status), strong: true),
          rows: [
            (s.category, c.category.name),
            (s.villageOrWard, c.locality.name),
            (s.filedOn, fmtDateTime(c.createdAt, lang)),
            if (due != null) (s.targetDate, fmtDate(due, lang)),
          ],
        ),
        const SizedBox(height: Space.lg),
        Row(
          children: [
            const Icon(Icons.notifications_none, size: 18, color: AppColors.text3),
            const SizedBox(width: Space.sm),
            Expanded(child: Text(s.weWillNotify, style: theme.bodySmall)),
          ],
        ),
        const SizedBox(height: Space.x3),
        BusyButton(
          label: s.trackThisComplaint,
          onPressed: () => context.pushReplacement('/complaints/${c.id}'),
        ),
        const SizedBox(height: Space.md),
        SecondaryButton(
          label: s.copyNumber,
          icon: Icons.copy_outlined,
          onPressed: () async {
            await Clipboard.setData(ClipboardData(text: c.trackingId));
            if (context.mounted) showSnack(context, s.copied);
          },
        ),
        const SizedBox(height: Space.sm),
        Center(
          child: TextButton(
            onPressed: () => context.go('/home'),
            style: TextButton.styleFrom(foregroundColor: AppColors.text2),
            child: Text(s.backToHome),
          ),
        ),
      ],
    );
  }
}
