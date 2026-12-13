import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/format.dart';
import '../../../core/utils/launch.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/panel.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';
import '../../public/data/public_api.dart';
import '../data/schemes_api.dart';
import 'schemes_screen.dart';

class SchemeDetailScreen extends ConsumerWidget {
  const SchemeDetailScreen({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    return Scaffold(
      appBar: buildAppBar(context, title: s.scheme, bordered: true),
      body: AsyncBody<SchemeDetail>(
        value: ref.watch(schemeDetailProvider(id)),
        onRetry: () => ref.invalidate(schemeDetailProvider(id)),
        builder: (scheme) => _Body(scheme: scheme),
      ),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.scheme});

  final SchemeDetail scheme;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final configDisclaimer = ref.watch(configProvider).valueOrNull?.schemeDisclaimer;
    final disclaimer = (configDisclaimer != null && configDisclaimer.isNotEmpty) ? configDisclaimer : scheme.disclaimer;
    final head = scheme.summary;
    final department = head.department;
    final process = scheme.applicationProcess;
    final url = scheme.officialUrl;
    final verified = head.lastVerifiedAt;

    return ListView(
      padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
      children: [
        Row(
          children: [
            LevelTag(level: head.level),
            const SizedBox(width: Space.sm),
            Expanded(child: Text(s.schemeCategory(head.category), style: theme.bodySmall)),
          ],
        ),
        const SizedBox(height: Space.md),
        Text(head.title, style: theme.headlineSmall),
        if (department != null && department.isNotEmpty) ...[
          const SizedBox(height: Space.sm),
          Text(department, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
        ],
        const SizedBox(height: Space.lg),
        Text(head.summary, style: theme.bodyLarge),
        if (disclaimer != null && disclaimer.isNotEmpty) ...[
          const SizedBox(height: Space.lg),
          NoteBox(child: Text(disclaimer)),
        ],
        if (scheme.description.isNotEmpty)
          TextBlock(
            title: s.aboutScheme,
            child: Text(scheme.description, style: theme.bodyMedium?.copyWith(height: 1.55)),
          ),
        if (scheme.eligibility.isNotEmpty)
          TextBlock(title: s.whoCanApply, child: BulletList(items: scheme.eligibility)),
        if (scheme.documentsRequired.isNotEmpty)
          TextBlock(title: s.documentsNeeded, child: BulletList(items: scheme.documentsRequired)),
        if (process != null && process.isNotEmpty)
          TextBlock(
            title: s.howToApply,
            child: Text(process, style: theme.bodyMedium?.copyWith(height: 1.55)),
          ),
        if (verified != null) ...[
          const SizedBox(height: Space.xxl),
          Text(s.lastVerified(fmtDate(verified, lang)), style: theme.bodySmall),
        ],
        if (url != null && url.isNotEmpty) ...[
          const SizedBox(height: Space.xl),
          SecondaryButton(
            label: s.openOfficialSite,
            icon: Icons.open_in_new,
            onPressed: () async {
              final ok = await openExternal(url);
              if (!ok && context.mounted) showSnack(context, s.couldNotOpenLink);
            },
          ),
          const SizedBox(height: Space.sm),
          Text(
            Uri.tryParse(url)?.host ?? url,
            textAlign: TextAlign.center,
            style: theme.labelSmall,
          ),
        ],
      ],
    );
  }
}
