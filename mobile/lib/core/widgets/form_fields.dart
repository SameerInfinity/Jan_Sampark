import 'package:material_ui/material_ui.dart';

import '../l10n/strings.dart';
import '../theme/tokens.dart';

OutlineInputBorder _border(Color color, [double width = 1]) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(Radii.control),
      borderSide: BorderSide(color: color, width: width),
    );

/// The one text-field style of the app: white field, hairline border, ink
/// blue when focused. Labels sit above the field (see [LabeledField]), so the
/// decoration carries only a hint and the error.
InputDecoration fieldDecoration(
  BuildContext context, {
  String? hint,
  String? error,
  Widget? prefixIcon,
  Widget? suffixIcon,
  String? prefixText,
  String? counterText,
}) {
  final theme = Theme.of(context).textTheme;
  return InputDecoration(
    hintText: hint,
    errorText: error,
    errorMaxLines: 3,
    // A text prefix (e.g. "+91") is drawn as a leading label so it is visible
    // before the field is focused; InputDecoration.prefixText only shows on focus.
    prefixIcon: prefixIcon ??
        (prefixText == null
            ? null
            : Padding(
                padding: const EdgeInsets.only(left: 14, right: 6),
                child: Text(prefixText.trim(), style: theme.bodyLarge?.copyWith(color: AppColors.text2)),
              )),
    prefixIconConstraints:
        prefixIcon == null && prefixText != null ? const BoxConstraints(minWidth: 0, minHeight: 0) : null,
    suffixIcon: suffixIcon,
    counterText: counterText,
    hintStyle: theme.bodyLarge?.copyWith(color: AppColors.text3),
    errorStyle: theme.bodySmall?.copyWith(color: AppColors.danger),
    filled: true,
    fillColor: AppColors.surface,
    isDense: false,
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    border: _border(AppColors.outlineStrong),
    enabledBorder: _border(AppColors.outlineStrong),
    focusedBorder: _border(AppColors.accent, 1.5),
    errorBorder: _border(AppColors.danger),
    focusedErrorBorder: _border(AppColors.danger, 1.5),
    disabledBorder: _border(AppColors.outline),
  );
}

/// A field label above the input, with "Optional" in muted text when the
/// field is not required.
class FieldLabel extends StatelessWidget {
  const FieldLabel(this.text, {super.key, this.optional = false});

  final String text;
  final bool optional;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final s = S.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.sm),
      child: Text.rich(
        TextSpan(
          text: text,
          style: theme.titleSmall,
          children: [
            if (optional)
              TextSpan(
                text: '  ${s.optional}',
                style: theme.bodySmall?.copyWith(color: AppColors.text3),
              ),
          ],
        ),
      ),
    );
  }
}

/// Label, field and an optional helper line, spaced as one group.
class LabeledField extends StatelessWidget {
  const LabeledField({
    super.key,
    required this.label,
    required this.child,
    this.optional = false,
    this.helper,
  });

  final String label;
  final Widget child;
  final bool optional;
  final String? helper;

  @override
  Widget build(BuildContext context) {
    final help = helper;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FieldLabel(label, optional: optional),
        child,
        if (help != null)
          Padding(
            padding: const EdgeInsets.only(top: Space.xs + 2),
            child: Text(help, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: AppColors.text3)),
          ),
      ],
    );
  }
}

/// A tappable field that opens a picker (locality, date, slot).
class PickerField extends StatelessWidget {
  const PickerField({
    super.key,
    required this.value,
    required this.placeholder,
    required this.onTap,
    this.icon = Icons.expand_more,
    this.error,
  });

  final String? value;
  final String placeholder;
  final VoidCallback onTap;
  final IconData icon;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    final current = value;
    final err = error;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Material(
          color: AppColors.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Radii.control),
            side: BorderSide(color: err != null ? AppColors.danger : AppColors.outlineStrong),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: Space.md),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        current ?? placeholder,
                        style: theme.bodyLarge?.copyWith(color: current == null ? AppColors.text3 : AppColors.text),
                      ),
                    ),
                    const SizedBox(width: Space.sm),
                    Icon(icon, size: 20, color: AppColors.text3),
                  ],
                ),
              ),
            ),
          ),
        ),
        if (err != null)
          Padding(
            padding: const EdgeInsets.only(left: 14, top: Space.sm),
            child: Text(err, style: theme.bodySmall?.copyWith(color: AppColors.danger)),
          ),
      ],
    );
  }
}
