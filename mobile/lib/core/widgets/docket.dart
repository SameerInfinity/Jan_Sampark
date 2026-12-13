import 'dart:math' as math;
import 'dart:ui' show PathOperation;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_theme.dart';
import '../theme/tokens.dart';

/// A docket or reference number in IBM Plex Mono: GRV-2026-000421.
class DocketText extends StatelessWidget {
  const DocketText(this.number, {super.key, this.size = 13, this.color = AppColors.text2, this.weight = FontWeight.w400});

  final String number;
  final double size;
  final Color color;
  final FontWeight weight;

  @override
  Widget build(BuildContext context) {
    return Text(
      number,
      style: AppType.mono(size: size, color: color, weight: weight),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
    );
  }
}

/// A ticket outline: rounded rectangle with a semicircle notch cut from each
/// side at [notchY] and a perforation between the notches — the tear line of
/// the receipt a citizen keeps.
class TicketBorder extends ShapeBorder {
  const TicketBorder({
    this.notchY = 96,
    this.radius = Radii.card,
    this.notchRadius = 8,
    this.side = const BorderSide(color: AppColors.outline),
  });

  final double notchY;
  final double radius;
  final double notchRadius;
  final BorderSide side;

  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.all(side.width);

  double _tearY(Rect rect) {
    final min = radius + notchRadius;
    final max = rect.height - radius - notchRadius;
    if (max <= min) return rect.top + rect.height / 2;
    return rect.top + math.max(min, math.min(max, notchY));
  }

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) {
    final outer = Path()..addRRect(RRect.fromRectAndRadius(rect, Radius.circular(radius)));
    final y = _tearY(rect);
    final notches = Path()
      ..addOval(Rect.fromCircle(center: Offset(rect.left, y), radius: notchRadius))
      ..addOval(Rect.fromCircle(center: Offset(rect.right, y), radius: notchRadius));
    return Path.combine(PathOperation.difference, outer, notches);
  }

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) =>
      getOuterPath(rect.deflate(side.width), textDirection: textDirection);

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {
    if (side.style == BorderStyle.none) return;
    final stroke = Paint()
      ..color = side.color
      ..style = PaintingStyle.stroke
      ..strokeWidth = side.width;
    final inset = rect.deflate(side.width / 2);
    canvas.drawPath(getOuterPath(inset), stroke);

    final y = _tearY(inset);
    final dash = Paint()
      ..color = AppColors.outlineStrong
      ..strokeWidth = 1;
    var x = inset.left + notchRadius + 6;
    final end = inset.right - notchRadius - 6;
    while (x < end) {
      canvas.drawLine(Offset(x, y), Offset(math.min(x + 4, end), y), dash);
      x += 8;
    }
  }

  @override
  ShapeBorder scale(double t) => TicketBorder(
        notchY: notchY * t,
        radius: radius * t,
        notchRadius: notchRadius * t,
        side: side.scale(t),
      );
}

/// The receipt stub: label and docket number above the tear line, the
/// particulars below it. Used on the complaint confirmation (large), detail
/// headers (regular) and anywhere a reference number is the main fact.
class ReceiptStub extends StatelessWidget {
  const ReceiptStub({
    super.key,
    required this.label,
    required this.number,
    this.status,
    this.rows = const <(String, String)>[],
    this.large = false,
    this.copyHint,
  });

  final String label;
  final String number;

  /// Shown under the tear line, before [rows].
  final Widget? status;

  /// Label / value pairs.
  final List<(String, String)> rows;
  final bool large;

  /// When set, long-pressing the number copies it and shows this message.
  final String? copyHint;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final topHeight = large ? 112.0 : 88.0;
    final numberStyle = AppType.mono(
      size: large ? 30 : 22,
      weight: FontWeight.w500,
      color: AppColors.text,
      letterSpacing: large ? 0.5 : 0,
    );

    Widget numberText = Text(number, style: numberStyle, maxLines: 1);
    final hint = copyHint;
    if (hint != null) {
      numberText = GestureDetector(
        behavior: HitTestBehavior.opaque,
        onLongPress: () {
          Clipboard.setData(ClipboardData(text: number));
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(SnackBar(content: Text(hint)));
        },
        child: numberText,
      );
    }

    return DecoratedBox(
      decoration: ShapeDecoration(
        color: AppColors.surface,
        shape: TicketBorder(notchY: topHeight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            height: topHeight,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: Space.xl, vertical: Space.lg),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(label, style: theme.labelSmall),
                    const SizedBox(height: Space.xs),
                    numberText,
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(Space.xl, Space.lg, Space.xl, Space.lg),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (status != null) ...[
                  status!,
                  if (rows.isNotEmpty) const SizedBox(height: Space.md),
                ],
                for (var i = 0; i < rows.length; i++)
                  Padding(
                    padding: EdgeInsets.only(top: i == 0 ? 0 : Space.sm),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SizedBox(
                          width: 112,
                          child: Text(rows[i].$1, style: theme.bodySmall?.copyWith(color: AppColors.text3)),
                        ),
                        Expanded(child: Text(rows[i].$2, style: theme.bodySmall?.copyWith(color: AppColors.text))),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
