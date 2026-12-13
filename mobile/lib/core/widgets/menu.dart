import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';
import 'panel.dart';

/// A row in a settings-style list: icon, label, an optional value and a
/// chevron.
class MenuRow extends StatelessWidget {
  const MenuRow({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.value,
    this.destructive = false,
    this.trailing,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final String? value;
  final bool destructive;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final color = destructive ? AppColors.danger : AppColors.text;
    final detail = value;
    final end = trailing;
    return InkWell(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 52),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.lg, vertical: Space.md),
          child: Row(
            children: [
              Icon(icon, size: 20, color: destructive ? AppColors.danger : AppColors.text2),
              const SizedBox(width: Space.md),
              Expanded(child: Text(label, style: theme.bodyLarge?.copyWith(color: color))),
              if (detail != null) ...[
                const SizedBox(width: Space.sm),
                Flexible(
                  child: Text(
                    detail,
                    style: theme.bodyMedium?.copyWith(color: AppColors.text3),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.end,
                  ),
                ),
              ],
              if (end != null) ...[const SizedBox(width: Space.sm), end],
              if (!destructive) ...[
                const SizedBox(width: Space.xs),
                const Icon(Icons.chevron_right, size: 20, color: AppColors.text3),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// A titled group of [MenuRow]s on one flat card, separated by hairlines.
class MenuGroup extends StatelessWidget {
  const MenuGroup({super.key, this.title, required this.children});

  final String? title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final heading = title;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (heading != null)
          Padding(
            padding: const EdgeInsets.only(left: Space.xs, bottom: Space.sm),
            child: Text(heading, style: Theme.of(context).textTheme.titleSmall?.copyWith(color: AppColors.text2)),
          ),
        Panel(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              for (var i = 0; i < children.length; i++) ...[
                if (i > 0) const Hairline(indent: 48),
                children[i],
              ],
            ],
          ),
        ),
      ],
    );
  }
}
