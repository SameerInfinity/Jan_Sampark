import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoPageTransitionsBuilder;
import 'package:material_ui/material_ui.dart';
import 'package:google_fonts/google_fonts.dart';

import '../l10n/app_lang.dart';
import 'tokens.dart';

const String _latinFamily = 'IBM Plex Sans';
const String _devanagariFamily = 'IBM Plex Sans Devanagari';
const String _monoFamily = 'IBM Plex Mono';

/// Type for the app. IBM Plex Sans for Latin, IBM Plex Sans Devanagari for
/// Hindi and Marathi (with the other family as fallback so mixed text such as
/// a Marathi village name inside English copy renders properly), and IBM Plex
/// Mono for docket numbers and other figures.
abstract final class AppType {
  static TextStyle _google(
    String family, {
    required double size,
    required double lineHeight,
    FontWeight weight = FontWeight.w400,
    Color color = AppColors.text,
    double letterSpacing = 0,
  }) {
    try {
      return GoogleFonts.getFont(
        family,
        fontSize: size,
        height: lineHeight / size,
        fontWeight: weight,
        color: color,
        letterSpacing: letterSpacing,
      );
    } catch (_) {
      // Font catalogue unavailable: fall back to the platform font.
      return TextStyle(
        fontSize: size,
        height: lineHeight / size,
        fontWeight: weight,
        color: color,
        letterSpacing: letterSpacing,
      );
    }
  }

  static TextStyle sans(
    AppLang lang, {
    required double size,
    required double lineHeight,
    FontWeight weight = FontWeight.w400,
    Color color = AppColors.text,
  }) {
    final devanagari = lang.isDevanagari;
    // Devanagari needs extra room above and below for matras.
    final lh = devanagari ? (lineHeight * 1.12).roundToDouble() : lineHeight;
    final primary = _google(
      devanagari ? _devanagariFamily : _latinFamily,
      size: size,
      lineHeight: lh,
      weight: weight,
      color: color,
    );
    final fallback = _google(
      devanagari ? _latinFamily : _devanagariFamily,
      size: size,
      lineHeight: lh,
      weight: weight,
      color: color,
    ).fontFamily;
    return primary.copyWith(fontFamilyFallback: <String>[if (fallback != null) fallback]);
  }

  static TextStyle mono({
    double size = 13,
    double? lineHeight,
    FontWeight weight = FontWeight.w400,
    Color color = AppColors.text2,
    double letterSpacing = 0,
  }) {
    return _google(
      _monoFamily,
      size: size,
      lineHeight: lineHeight ?? (size * 1.3).roundToDouble(),
      weight: weight,
      color: color,
      letterSpacing: letterSpacing,
    ).copyWith(fontFeatures: const <FontFeature>[FontFeature.tabularFigures()]);
  }

  static TextTheme textTheme(AppLang l) {
    return TextTheme(
      displaySmall: sans(l, size: 32, lineHeight: 38, weight: FontWeight.w500),
      headlineMedium: sans(l, size: 28, lineHeight: 34, weight: FontWeight.w500),
      headlineSmall: sans(l, size: 24, lineHeight: 30, weight: FontWeight.w500),
      titleLarge: sans(l, size: 20, lineHeight: 26, weight: FontWeight.w500),
      titleMedium: sans(l, size: 16, lineHeight: 22, weight: FontWeight.w500),
      titleSmall: sans(l, size: 14, lineHeight: 20, weight: FontWeight.w500),
      bodyLarge: sans(l, size: 16, lineHeight: 24),
      bodyMedium: sans(l, size: 15, lineHeight: 22),
      bodySmall: sans(l, size: 13, lineHeight: 18, color: AppColors.text2),
      labelLarge: sans(l, size: 15, lineHeight: 20, weight: FontWeight.w500),
      labelMedium: sans(l, size: 13, lineHeight: 16, weight: FontWeight.w500, color: AppColors.text2),
      labelSmall: sans(l, size: 12, lineHeight: 16, color: AppColors.text3),
    );
  }
}

/// Figures in lists and stat tiles line up in columns.
const List<FontFeature> tabular = <FontFeature>[FontFeature.tabularFigures()];

final Map<AppLang, ThemeData> _themeCache = <AppLang, ThemeData>{};

ThemeData buildAppTheme(AppLang lang) => _themeCache.putIfAbsent(lang, () => _buildTheme(lang));

ThemeData _buildTheme(AppLang lang) {
  final text = AppType.textTheme(lang);
  const scheme = ColorScheme(
    brightness: Brightness.light,
    primary: AppColors.accent,
    onPrimary: AppColors.white,
    primaryContainer: AppColors.accentWash,
    onPrimaryContainer: AppColors.accent,
    secondary: AppColors.text2,
    onSecondary: AppColors.white,
    secondaryContainer: AppColors.raised,
    onSecondaryContainer: AppColors.text,
    tertiary: StatusColors.progress,
    onTertiary: AppColors.white,
    error: AppColors.danger,
    onError: AppColors.white,
    errorContainer: AppColors.dangerWash,
    onErrorContainer: AppColors.danger,
    surface: AppColors.surface,
    onSurface: AppColors.text,
    onSurfaceVariant: AppColors.text2,
    surfaceContainerLowest: AppColors.white,
    surfaceContainerLow: AppColors.page,
    surfaceContainer: AppColors.raised,
    surfaceContainerHigh: AppColors.raised,
    surfaceContainerHighest: AppColors.raised,
    outline: AppColors.outlineStrong,
    outlineVariant: AppColors.outline,
    shadow: Color(0xFF000000),
    scrim: Color(0xFF000000),
    inverseSurface: AppColors.text,
    onInverseSurface: AppColors.white,
    inversePrimary: AppColors.accentWash,
    surfaceTint: Color(0x00000000),
  );

  final buttonShape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control));
  final labelLarge = text.labelLarge;

  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    colorScheme: scheme,
    scaffoldBackgroundColor: AppColors.page,
    canvasColor: AppColors.page,
    textTheme: text,
    splashFactory: InkRipple.splashFactory,
    splashColor: const Color(0x14171717),
    highlightColor: const Color(0x0A171717),
    hoverColor: const Color(0x0A171717),
    focusColor: const Color(0x1F2F4BB8),
    dividerColor: AppColors.outline,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    pageTransitionsTheme: const PageTransitionsTheme(
      builders: <TargetPlatform, PageTransitionsBuilder>{
        TargetPlatform.android: CalmPageTransitionsBuilder(),
        TargetPlatform.iOS: CupertinoPageTransitionsBuilder(),
      },
    ),
    iconTheme: const IconThemeData(color: AppColors.text2, size: 20),
    dividerTheme: const DividerThemeData(color: AppColors.outline, thickness: 1, space: 1),
    textSelectionTheme: const TextSelectionThemeData(
      cursorColor: AppColors.accent,
      selectionColor: AppColors.selection,
      selectionHandleColor: AppColors.accent,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.accent,
        foregroundColor: AppColors.white,
        disabledBackgroundColor: AppColors.raised,
        disabledForegroundColor: AppColors.text3,
        minimumSize: const Size(64, kTouch),
        padding: const EdgeInsets.symmetric(horizontal: Space.xl),
        shape: buttonShape,
        textStyle: labelLarge,
        elevation: 0,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.text,
        backgroundColor: AppColors.surface,
        disabledForegroundColor: AppColors.text3,
        minimumSize: const Size(64, kTouch),
        padding: const EdgeInsets.symmetric(horizontal: Space.xl),
        side: const BorderSide(color: AppColors.outlineStrong),
        shape: buttonShape,
        textStyle: labelLarge,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.accent,
        minimumSize: const Size(kTouch, kTouch),
        padding: const EdgeInsets.symmetric(horizontal: Space.md),
        shape: buttonShape,
        textStyle: labelLarge,
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: const Color(0x00000000),
      indicatorColor: AppColors.raised,
      elevation: 0,
      height: 64,
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      labelTextStyle: WidgetStateProperty.resolveWith<TextStyle?>((states) {
        final selected = states.contains(WidgetState.selected);
        return text.labelSmall?.copyWith(
          color: selected ? AppColors.text : AppColors.text3,
          fontWeight: selected ? FontWeight.w500 : FontWeight.w400,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith<IconThemeData?>((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(size: 20, color: selected ? AppColors.text : AppColors.text3);
      }),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: AppColors.text,
      contentTextStyle: text.bodyMedium?.copyWith(color: AppColors.white),
      actionTextColor: AppColors.accentWash,
      behavior: SnackBarBehavior.floating,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.control)),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Color(0x00000000),
      modalBackgroundColor: AppColors.surface,
      showDragHandle: true,
      dragHandleColor: AppColors.outlineStrong,
      elevation: 0,
      modalElevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(Radii.sheet))),
    ),
    checkboxTheme: CheckboxThemeData(
      fillColor: WidgetStateProperty.resolveWith<Color?>(
        (states) => states.contains(WidgetState.selected) ? AppColors.accent : const Color(0x00000000),
      ),
      checkColor: WidgetStateProperty.all<Color?>(AppColors.white),
      side: const BorderSide(color: AppColors.text3, width: 1.5),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
    ),
    radioTheme: RadioThemeData(
      fillColor: WidgetStateProperty.resolveWith<Color?>(
        (states) => states.contains(WidgetState.selected) ? AppColors.accent : AppColors.text3,
      ),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: AppColors.accent,
      linearTrackColor: AppColors.raised,
      circularTrackColor: Color(0x00000000),
    ),
  );
}

/// Page transition: a short fade and a 2% rise on the one easing curve.
class CalmPageTransitionsBuilder extends PageTransitionsBuilder {
  const CalmPageTransitionsBuilder();

  @override
  Widget buildTransitions<T>(
    PageRoute<T> route,
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    final fade = animation.drive(CurveTween(curve: Motion.ease));
    final rise = animation.drive(
      Tween<Offset>(begin: const Offset(0, 0.02), end: Offset.zero).chain(CurveTween(curve: Motion.ease)),
    );
    return FadeTransition(
      opacity: fade,
      child: SlideTransition(position: rise, child: child),
    );
  }
}
