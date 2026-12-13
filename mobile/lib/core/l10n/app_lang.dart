import 'package:flutter/widgets.dart';

/// The three languages of the constituency. `serverCode` is the value the API
/// stores on the user (EN / HI / MR); `code` is used for `?lang=`,
/// `Accept-Language`, Flutter's [Locale] and intl formatting.
enum AppLang {
  en('en', 'EN', 'English'),
  hi('hi', 'HI', 'हिंदी'),
  mr('mr', 'MR', 'मराठी');

  const AppLang(this.code, this.serverCode, this.nativeName);

  final String code;
  final String serverCode;
  final String nativeName;

  Locale get locale => Locale(code);

  bool get isDevanagari => this != AppLang.en;

  static AppLang fromCode(String? code) {
    switch (code?.toLowerCase()) {
      case 'hi':
        return AppLang.hi;
      case 'mr':
        return AppLang.mr;
      default:
        return AppLang.en;
    }
  }
}
