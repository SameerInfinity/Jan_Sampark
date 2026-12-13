import 'package:material_ui/material_ui.dart';

import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/brand.dart';

/// Shown while the saved session is checked. The router moves on by itself.
class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(Space.xxl),
          child: Column(
            children: [
              const Spacer(flex: 3),
              const Wordmark(large: true),
              const SizedBox(height: Space.lg),
              Text(
                s.tagline,
                textAlign: TextAlign.center,
                style: theme.bodySmall?.copyWith(color: AppColors.text3),
              ),
              const Spacer(flex: 4),
              const DeveloperCredit(),
            ],
          ),
        ),
      ),
    );
  }
}
