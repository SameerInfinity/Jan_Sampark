import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';

/// A segmented control: a raised track with the selected segment lifted onto
/// a white surface with a hairline.
class Segmented<T> extends StatelessWidget {
  const Segmented({super.key, required this.segments, required this.value, required this.onChanged});

  final List<(T, String)> segments;
  final T value;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(Space.xs),
      decoration: BoxDecoration(
        color: AppColors.raised,
        borderRadius: BorderRadius.circular(Radii.control),
      ),
      child: Row(
        children: [
          for (final segment in segments)
            Expanded(
              child: Semantics(
                button: true,
                selected: segment.$1 == value,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => onChanged(segment.$1),
                  child: AnimatedContainer(
                    duration: Motion.fast,
                    curve: Motion.ease,
                    constraints: const BoxConstraints(minHeight: 40),
                    alignment: Alignment.center,
                    padding: const EdgeInsets.symmetric(horizontal: Space.sm, vertical: Space.sm),
                    decoration: BoxDecoration(
                      color: segment.$1 == value ? AppColors.surface : AppColors.raised,
                      borderRadius: BorderRadius.circular(Radii.control - Space.xs),
                      border: Border.all(
                        color: segment.$1 == value ? AppColors.outline : AppColors.raised,
                      ),
                    ),
                    child: Text(
                      segment.$2,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: theme.labelMedium?.copyWith(
                        color: segment.$1 == value ? AppColors.text : AppColors.text2,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
