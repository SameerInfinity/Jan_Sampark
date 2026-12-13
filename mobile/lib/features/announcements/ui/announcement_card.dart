import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/panel.dart';
import '../data/announcements_api.dart';

class AnnouncementCard extends ConsumerWidget {
  const AnnouncementCard({super.key, required this.announcement, this.compact = false});

  final Announcement announcement;

  /// Home screen: no image, two lines of text.
  final bool compact;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final a = announcement;
    final image = a.imageUrl;
    final locality = a.localityName;

    return Panel(
      padding: EdgeInsets.zero,
      onTap: () => context.push('/announcements/${a.id}'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (image != null && !compact)
            AspectRatio(
              aspectRatio: 16 / 9,
              child: Image.network(
                image,
                fit: BoxFit.cover,
                cacheWidth: 1080,
                errorBuilder: (context, error, stack) => const ColoredBox(color: AppColors.raised),
              ),
            ),
          Padding(
            padding: const EdgeInsets.all(Space.lg),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    if (a.isPinned) ...[
                      const Icon(Icons.push_pin_outlined, size: 14, color: AppColors.accent),
                      const SizedBox(width: Space.xs),
                    ],
                    Expanded(
                      child: Text(
                        s.announcementType(a.type),
                        style: theme.labelMedium?.copyWith(color: a.isPinned ? AppColors.accent : AppColors.text2),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Text(fmtDate(a.publishedAt, lang), style: theme.bodySmall),
                  ],
                ),
                const SizedBox(height: Space.sm),
                Text(a.title, style: theme.titleSmall, maxLines: 2, overflow: TextOverflow.ellipsis),
                const SizedBox(height: Space.xs),
                Text(
                  a.body,
                  style: theme.bodySmall?.copyWith(color: AppColors.text2),
                  maxLines: compact ? 2 : 3,
                  overflow: TextOverflow.ellipsis,
                ),
                if (locality != null && !compact) ...[
                  const SizedBox(height: Space.sm),
                  Row(
                    children: [
                      const Icon(Icons.place_outlined, size: 14, color: AppColors.text3),
                      const SizedBox(width: Space.xs),
                      Expanded(child: Text(s.onlyFor(locality), style: theme.bodySmall)),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
