import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/account_api.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/app_lang.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/dialogs.dart';

/// Lets the user switch language. The interface changes at once; when signed
/// in, the account is updated too, so notifications follow.
Future<void> showLanguageSheet(BuildContext context) async {
  final container = ProviderScope.containerOf(context, listen: false);
  final current = container.read(localeControllerProvider);
  final chosen = await showModalBottomSheet<AppLang>(
    context: context,
    builder: (sheetContext) => _LanguageSheet(current: current),
  );
  if (chosen == null || chosen == current) return;
  await container.read(localeControllerProvider.notifier).set(chosen);
  if (container.read(currentUserProvider) == null) return;
  try {
    final updated = await container.read(meApiProvider).update(<String, dynamic>{'language': chosen.serverCode});
    container.read(authControllerProvider.notifier).setUser(updated);
  } catch (e) {
    // The interface has already switched; the account follows at next sign-in.
    debugPrint('Could not save the language on the account: $e');
  }
}

class _LanguageSheet extends StatelessWidget {
  const _LanguageSheet({required this.current});

  final AppLang current;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return SheetBody(
      title: s.language,
      child: Column(
        children: [
          for (final lang in const [AppLang.mr, AppLang.hi, AppLang.en])
            LanguageOption(
              lang: lang,
              selected: lang == current,
              onTap: () => Navigator.of(context).pop(lang),
            ),
        ],
      ),
    );
  }
}

/// A language row: the name in its own script, the English name under it.
class LanguageOption extends StatelessWidget {
  const LanguageOption({super.key, required this.lang, required this.selected, required this.onTap});

  final AppLang lang;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final english = switch (lang) {
      AppLang.mr => 'Marathi',
      AppLang.hi => 'Hindi',
      AppLang.en => 'English',
    };
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.sm),
      child: Material(
        color: selected ? AppColors.accentWash : AppColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.card),
          side: BorderSide(color: selected ? AppColors.accent : AppColors.outline, width: selected ? 1.5 : 1),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Space.lg, vertical: Space.md),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(lang.nativeName, style: theme.titleMedium?.copyWith(fontSize: 18)),
                      if (lang != AppLang.en)
                        Text(english, style: theme.bodySmall?.copyWith(color: AppColors.text3)),
                    ],
                  ),
                ),
                AnimatedOpacity(
                  opacity: selected ? 1 : 0,
                  duration: Motion.fast,
                  curve: Motion.ease,
                  child: const Icon(Icons.check, color: AppColors.accent, size: 20),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
