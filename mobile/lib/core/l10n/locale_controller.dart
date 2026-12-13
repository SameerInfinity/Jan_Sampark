import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app_lang.dart';
import 'strings.dart';

/// Overridden in main() with the instance loaded before runApp.
final sharedPrefsProvider = Provider<SharedPreferences>(
  (ref) => throw UnimplementedError('sharedPrefsProvider must be overridden in main()'),
);

/// The interface language, persisted on the device.
class LocaleController extends Notifier<AppLang> {
  static const _key = 'app.lang';

  @override
  AppLang build() {
    final saved = ref.watch(sharedPrefsProvider).getString(_key);
    if (saved != null) return AppLang.fromCode(saved);
    // First run: preselect the phone's language when it is one of ours.
    return AppLang.fromCode(WidgetsBinding.instance.platformDispatcher.locale.languageCode);
  }

  Future<void> set(AppLang lang) async {
    state = lang;
    await ref.read(sharedPrefsProvider).setString(_key, lang.code);
  }
}

final localeControllerProvider = NotifierProvider<LocaleController, AppLang>(LocaleController.new);

/// Strings for code that has a [Ref] but no [BuildContext].
final stringsProvider = Provider<S>((ref) => S(ref.watch(localeControllerProvider)));

class OnboardingState {
  const OnboardingState({required this.languageChosen, required this.onboardingDone});

  final bool languageChosen;
  final bool onboardingDone;
}

/// First-run steps: choose a language, then a short introduction.
class OnboardingController extends Notifier<OnboardingState> {
  static const _langKey = 'app.langChosen';
  static const _doneKey = 'app.onboarded';

  @override
  OnboardingState build() {
    final prefs = ref.watch(sharedPrefsProvider);
    return OnboardingState(
      languageChosen: prefs.getBool(_langKey) ?? false,
      onboardingDone: prefs.getBool(_doneKey) ?? false,
    );
  }

  Future<void> markLanguageChosen() async {
    state = OnboardingState(languageChosen: true, onboardingDone: state.onboardingDone);
    await ref.read(sharedPrefsProvider).setBool(_langKey, true);
  }

  Future<void> finish() async {
    state = const OnboardingState(languageChosen: true, onboardingDone: true);
    await ref.read(sharedPrefsProvider).setBool(_doneKey, true);
  }
}

final onboardingProvider = NotifierProvider<OnboardingController, OnboardingState>(OnboardingController.new);
