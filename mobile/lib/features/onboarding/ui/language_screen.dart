import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_lang.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/brand.dart';
import '../../../core/widgets/scroll_fill.dart';
import '../../profile/ui/language_sheet.dart';

/// First run: choose मराठी, हिंदी or English. The screen switches language as
/// soon as an option is tapped, so the button below reads in the choice.
class LanguageScreen extends ConsumerWidget {
  const LanguageScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final current = ref.watch(localeControllerProvider);

    return Scaffold(
      body: SafeArea(
        child: ScrollFill(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.x3, Space.page, Space.page),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Align(alignment: Alignment.centerLeft, child: Wordmark()),
              const SizedBox(height: Space.x4),
              // Written in all three languages: nothing has been chosen yet.
              Text('भाषा निवडा', style: theme.headlineSmall),
              const SizedBox(height: Space.xs),
              Text(
                'भाषा चुनें  ·  Choose your language',
                style: theme.bodyMedium?.copyWith(color: AppColors.text2),
              ),
              const SizedBox(height: Space.xxl),
              for (final lang in const [AppLang.mr, AppLang.hi, AppLang.en])
                LanguageOption(
                  lang: lang,
                  selected: lang == current,
                  onTap: () => ref.read(localeControllerProvider.notifier).set(lang),
                ),
              const Spacer(),
              const SizedBox(height: Space.xxl),
              Text(s.languageLaterHint, style: theme.bodySmall?.copyWith(color: AppColors.text3)),
              const SizedBox(height: Space.lg),
              FilledButton(
                onPressed: () async {
                  // Read before the await: ref must not be used once the
                  // widget may have been unmounted.
                  final onboarding = ref.read(onboardingProvider.notifier);
                  // Persist the preselected language even if it was never tapped.
                  await ref.read(localeControllerProvider.notifier).set(current);
                  await onboarding.markLanguageChosen();
                },
                child: Text(s.continueLabel),
              ),
              const SizedBox(height: Space.lg),
              const DeveloperCredit(),
            ],
          ),
        ),
      ),
    );
  }
}
