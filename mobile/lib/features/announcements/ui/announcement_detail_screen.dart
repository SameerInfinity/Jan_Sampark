import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/image_viewer.dart';
import '../../../core/widgets/states.dart';
import '../data/announcements_api.dart';

class AnnouncementDetailScreen extends ConsumerWidget {
  const AnnouncementDetailScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.announcement, bordered: true),
      body: AsyncBody<Announcement>(
        value: ref.watch(announcementDetailProvider(id)),
        onRetry: () => ref.invalidate(announcementDetailProvider(id)),
        builder: (a) => _Body(announcement: a),
      ),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.announcement});

  final Announcement announcement;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final a = announcement;
    final image = a.imageUrl;
    final locality = a.localityName;
    final expires = a.expiresAt;

    return ListView(
      padding: const EdgeInsets.only(bottom: Space.x5),
      children: [
        if (image != null)
          GestureDetector(
            onTap: () => showImageViewer(context, image),
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: Image.network(
                image,
                fit: BoxFit.cover,
                errorBuilder: (context, error, stack) => const ColoredBox(color: AppColors.raised),
              ),
            ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${s.announcementType(a.type)} · ${fmtDate(a.publishedAt, lang)}',
                style: theme.labelMedium?.copyWith(color: AppColors.text2),
              ),
              const SizedBox(height: Space.sm),
              Text(a.title, style: theme.headlineSmall),
              const SizedBox(height: Space.lg),
              SelectableText(a.body, style: theme.bodyLarge?.copyWith(height: 1.6)),
              if (locality != null) ...[
                const SizedBox(height: Space.xl),
                Row(
                  children: [
                    const Icon(Icons.place_outlined, size: 16, color: AppColors.text3),
                    const SizedBox(width: Space.xs),
                    Expanded(child: Text(s.onlyFor(locality), style: theme.bodySmall)),
                  ],
                ),
              ],
              if (expires != null) ...[
                const SizedBox(height: Space.sm),
                Text(s.validUntil(fmtDate(expires, lang)), style: theme.bodySmall),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
