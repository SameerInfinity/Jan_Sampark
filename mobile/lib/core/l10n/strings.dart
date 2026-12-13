import 'package:flutter/widgets.dart';

import '../api/api_exception.dart';
import 'app_lang.dart';

part 'strings_common.dart';
part 'strings_auth.dart';
part 'strings_home.dart';
part 'strings_complaints.dart';
part 'strings_services.dart';
part 'strings_internships.dart';
part 'strings_profile.dart';
part 'strings_status.dart';
part 'strings_errors.dart';

/// Every user-visible string in the app, in English, Hindi and Marathi.
///
/// Hand-written, no code generation. Each getter lists the three versions
/// side by side so a reviewer can read them together:
///
///   String get fileComplaint => _p('File a complaint', 'शिकायत दर्ज करें', 'तक्रार नोंदवा');
///
/// Getters live in extensions in the `part` files, grouped by feature; they
/// are all in scope wherever this library is imported.
class S {
  const S(this.lang);

  final AppLang lang;

  /// Picks the version for the current language.
  String _p(String en, String hi, String mr) => switch (lang) {
        AppLang.en => en,
        AppLang.hi => hi,
        AppLang.mr => mr,
      };

  static S of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<StringsScope>();
    return scope?.strings ?? const S(AppLang.en);
  }
}

/// Provides [S] to the widget tree; placed in MaterialApp.builder.
class StringsScope extends InheritedWidget {
  const StringsScope({super.key, required this.strings, required super.child});

  final S strings;

  @override
  bool updateShouldNotify(StringsScope oldWidget) => oldWidget.strings.lang != strings.lang;
}
