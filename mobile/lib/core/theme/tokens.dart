import 'package:material_ui/material_ui.dart';

/// Design tokens shared with the office dashboard.
///
/// Graphite neutrals carry every surface; ink blue is the only accent and is
/// kept for the primary action, the selection and one key figure per screen.
abstract final class AppColors {
  static const Color page = Color(0xFFFAFAFA);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color raised = Color(0xFFF4F4F5);

  static const Color text = Color(0xFF171717);
  static const Color text2 = Color(0xFF525252);
  static const Color text3 = Color(0xFF737373);

  static const Color outline = Color(0xFFE5E5E5);
  static const Color outlineStrong = Color(0xFFD4D4D4);

  static const Color accent = Color(0xFF2F4BB8);
  static const Color accentWash = Color(0xFFEEF1FA);

  static const Color danger = Color(0xFFDC2626);
  static const Color dangerWash = Color(0xFFFDF2F2);
  static const Color positive = Color(0xFF16A34A);
  static const Color warning = Color(0xFFD29922);

  static const Color white = Color(0xFFFFFFFF);
  static const Color scrim = Color(0x66000000);
  static const Color selection = Color(0x332F4BB8);
}

/// One palette for every lifecycle in the app: complaints, applications,
/// appointments, events and placements map onto these six steps.
abstract final class StatusColors {
  static const Color submitted = Color(0xFFA1A1AA);
  static const Color review = Color(0xFFD29922);
  static const Color assigned = Color(0xFF2F4BB8);
  static const Color progress = Color(0xFF0F8B8D);
  static const Color resolved = Color(0xFF16A34A);
  static const Color closed = Color(0xFF525252);
}

/// 4px grid.
abstract final class Space {
  static const double xs = 4;
  static const double sm = 8;
  static const double md = 12;
  static const double lg = 16;
  static const double xl = 20;
  static const double xxl = 24;
  static const double x3 = 32;
  static const double x4 = 40;
  static const double x5 = 48;
  static const double x6 = 64;

  /// Horizontal page padding.
  static const double page = 20;
}

abstract final class Radii {
  static const double tag = 6;
  static const double control = 10;
  static const double card = 12;
  static const double sheet = 16;
}

/// One easing curve, a few durations.
abstract final class Motion {
  static const Curve ease = Cubic(0.22, 1, 0.36, 1);
  static const Duration fast = Duration(milliseconds: 160);
  static const Duration medium = Duration(milliseconds: 220);
  static const Duration slow = Duration(milliseconds: 360);
}

/// Minimum comfortable touch target.
const double kTouch = 48;
