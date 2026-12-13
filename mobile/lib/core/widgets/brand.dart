import 'package:material_ui/material_ui.dart';

import '../l10n/app_lang.dart';
import '../l10n/strings.dart';
import '../theme/app_theme.dart';
import '../theme/tokens.dart';

/// The flat mark: the letter ज inside a square outline, like the office's
/// rubber stamp. One colour, no gradient.
class AppMark extends StatelessWidget {
  const AppMark({super.key, this.size = 40});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(size / 4),
        border: Border.all(color: AppColors.accent, width: size >= 56 ? 2 : 1.5),
      ),
      child: Text(
        'ज',
        style: AppType.sans(AppLang.hi, size: size * 0.5, lineHeight: size * 0.6, weight: FontWeight.w500, color: AppColors.accent),
      ),
    );
  }
}

/// "Jan Sampark" with its Devanagari name underneath.
class Wordmark extends StatelessWidget {
  const Wordmark({super.key, this.large = false});

  final bool large;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        AppMark(size: large ? 56 : 36),
        SizedBox(width: large ? Space.lg : Space.md),
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Jan Sampark',
              style: AppType.sans(AppLang.en, size: large ? 24 : 17, lineHeight: large ? 28 : 20, weight: FontWeight.w500),
            ),
            Text(
              'जनसंपर्क',
              style: AppType.sans(AppLang.mr, size: large ? 15 : 12, lineHeight: large ? 20 : 16, color: AppColors.text3),
            ),
          ],
        ),
      ],
    );
  }
}

/// "Platform developed by NKSKILLEDGE Private Limited", small and muted.
class DeveloperCredit extends StatelessWidget {
  const DeveloperCredit({super.key, this.align = TextAlign.center});

  final TextAlign align;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    return Text(
      s.developedBy,
      textAlign: align,
      style: Theme.of(context).textTheme.labelSmall,
    );
  }
}
