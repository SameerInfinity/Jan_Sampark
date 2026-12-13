import 'package:material_ui/material_ui.dart';

import '../theme/tokens.dart';

/// The app bar used on every screen: page-coloured, flat, left-aligned title.
/// Built per screen rather than through ThemeData.appBarTheme so it does not
/// depend on the theme-class names that changed across Flutter releases.
PreferredSizeWidget buildAppBar(
  BuildContext context, {
  String? title,
  List<Widget>? actions,
  PreferredSizeWidget? bottom,
  bool bordered = false,
  bool automaticallyImplyLeading = true,
}) {
  final text = title;
  return AppBar(
    title: text == null ? null : Text(text),
    titleTextStyle: Theme.of(context).textTheme.titleMedium?.copyWith(fontSize: 17),
    backgroundColor: AppColors.page,
    foregroundColor: AppColors.text,
    surfaceTintColor: AppColors.page,
    elevation: 0,
    scrolledUnderElevation: 0,
    centerTitle: false,
    titleSpacing: automaticallyImplyLeading ? 0 : Space.page,
    automaticallyImplyLeading: automaticallyImplyLeading,
    iconTheme: const IconThemeData(color: AppColors.text, size: 20),
    actionsIconTheme: const IconThemeData(color: AppColors.text2, size: 20),
    shape: bordered ? const Border(bottom: BorderSide(color: AppColors.outline)) : null,
    actions: actions,
    bottom: bottom,
  );
}
