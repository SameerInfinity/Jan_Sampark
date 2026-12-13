import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';

/// A filter choice. The visible pill is 36 tall; the hit area is 48.
class FilterPill extends StatelessWidget {
  const FilterPill({super.key, required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Semantics(
      button: true,
      selected: selected,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: AnimatedContainer(
            duration: Motion.fast,
            curve: Motion.ease,
            height: 36,
            padding: const EdgeInsets.symmetric(horizontal: 14),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: selected ? AppColors.text : AppColors.surface,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: selected ? AppColors.text : AppColors.outlineStrong),
            ),
            child: Text(
              label,
              style: theme.labelMedium?.copyWith(color: selected ? AppColors.white : AppColors.text2),
            ),
          ),
        ),
      ),
    );
  }
}

/// A horizontally scrolling row of [FilterPill]s that bleeds to the screen
/// edges.
class PillRow extends StatelessWidget {
  const PillRow({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: kTouch,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: Space.page),
        itemCount: children.length,
        separatorBuilder: (context, index) => const SizedBox(width: Space.sm),
        itemBuilder: (context, index) => children[index],
      ),
    );
  }
}
