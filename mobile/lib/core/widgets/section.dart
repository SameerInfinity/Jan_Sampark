import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';

/// A section title with an optional text action on the right.
class SectionHeader extends StatelessWidget {
  const SectionHeader({super.key, required this.title, this.actionLabel, this.onAction, this.padding});

  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    final label = actionLabel;
    return Padding(
      padding: padding ?? EdgeInsets.zero,
      child: SizedBox(
        height: kTouch,
        child: Row(
          children: [
            Expanded(child: Text(title, style: Theme.of(context).textTheme.titleMedium)),
            if (label != null && onAction != null)
              TextButton(
                onPressed: onAction,
                style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: Space.sm)),
                child: Text(label),
              ),
          ],
        ),
      ),
    );
  }
}

/// Label above value, for detail screens.
class InfoRow extends StatelessWidget {
  const InfoRow({super.key, required this.label, required this.value, this.icon, this.mono = false, this.trailing});

  final String label;
  final String value;
  final IconData? icon;
  final bool mono;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final leading = icon;
    final end = trailing;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Space.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (leading != null) ...[
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Icon(leading, size: 18, color: AppColors.text3),
            ),
            const SizedBox(width: Space.md),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: theme.labelSmall),
                const SizedBox(height: 2),
                Text(value, style: theme.bodyMedium),
              ],
            ),
          ),
          if (end != null) ...[const SizedBox(width: Space.sm), end],
        ],
      ),
    );
  }
}

/// A plain list with small square bullets.
class BulletList extends StatelessWidget {
  const BulletList({super.key, required this.items, this.numbered = false});

  final List<String> items;
  final bool numbered;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < items.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: Space.sm),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  width: 24,
                  child: numbered
                      ? Text('${i + 1}.', style: theme.bodyMedium?.copyWith(color: AppColors.text3))
                      : Padding(
                          padding: const EdgeInsets.only(top: 9),
                          child: Container(width: 5, height: 5, color: AppColors.text3),
                        ),
                ),
                Expanded(child: Text(items[i], style: theme.bodyMedium)),
              ],
            ),
          ),
      ],
    );
  }
}

/// A heading and body block for long text on detail screens.
class TextBlock extends StatelessWidget {
  const TextBlock({super.key, required this.title, required this.child});

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Space.xxl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: Theme.of(context).textTheme.titleSmall),
          const SizedBox(height: Space.sm),
          child,
        ],
      ),
    );
  }
}
