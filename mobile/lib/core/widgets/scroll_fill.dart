import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// A column screen that fills the viewport (so [Spacer]s push the footer
/// down) but scrolls when the text is large or the keyboard is open.
class ScrollFill extends StatelessWidget {
  const ScrollFill({super.key, required this.child, this.padding = EdgeInsets.zero});

  /// Usually a [Column]; [Spacer]s inside it are allowed.
  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) => SingleChildScrollView(
        padding: padding,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: math.max(0.0, constraints.maxHeight - padding.vertical)),
          child: IntrinsicHeight(child: child),
        ),
      ),
    );
  }
}
