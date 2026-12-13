import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/icons.dart';
import '../../../core/widgets/docket.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/status_label.dart';
import '../data/complaints_api.dart';

/// One complaint in a list: docket number and status on top, the title, then
/// category, place and date.
class ComplaintCard extends ConsumerWidget {
  const ComplaintCard({super.key, required this.complaint});

  final ComplaintSummary complaint;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final c = complaint;
    return Panel(
      onTap: () => context.push('/complaints/${c.id}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: DocketText(c.trackingId)),
              const SizedBox(width: Space.sm),
              StatusLabel(tone: complaintTone(c.status), label: s.complaintStatus(c.status)),
            ],
          ),
          const SizedBox(height: Space.sm),
          Text(c.title, style: theme.titleSmall, maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: Space.sm),
          Row(
            children: [
              Icon(categoryIcon(c.category.extra), size: 16, color: AppColors.text3),
              const SizedBox(width: Space.xs + 2),
              Flexible(
                child: Text(
                  c.category.name,
                  style: theme.bodySmall,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              _Dot(),
              Flexible(
                child: Text(
                  c.locality.name,
                  style: theme.bodySmall,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              _Dot(),
              Text(fmtDate(c.createdAt, lang), style: theme.bodySmall),
            ],
          ),
          if (c.isOverdue) ...[
            const SizedBox(height: Space.sm),
            Text(s.pastTargetDate, style: theme.bodySmall?.copyWith(color: AppColors.warning)),
          ],
        ],
      ),
    );
  }
}

class _Dot extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Space.xs + 2),
      child: Text('·', style: Theme.of(context).textTheme.bodySmall),
    );
  }
}
