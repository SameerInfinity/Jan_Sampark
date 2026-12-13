import 'package:material_ui/material_ui.dart';
import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' hide GlobalCupertinoLocalizations, GlobalMaterialLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/auth/auth_controller.dart';
import 'core/l10n/app_lang.dart';
import 'core/l10n/locale_controller.dart';
import 'core/l10n/strings.dart';
import 'core/push/push_service.dart';
import 'core/router/router.dart';
import 'core/theme/app_theme.dart';
import 'core/utils/revision.dart';
import 'core/widgets/dialogs.dart';

class JanSamparkApp extends ConsumerStatefulWidget {
  const JanSamparkApp({super.key});

  @override
  ConsumerState<JanSamparkApp> createState() => _JanSamparkAppState();
}

class _JanSamparkAppState extends ConsumerState<JanSamparkApp> {
  /// A notification tapped before the session was restored.
  String? _pendingRoute;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      ref.read(pushServiceProvider).start(openRoute: _openRoute, onForeground: _onForeground);
    });
  }

  void _openRoute(String route) {
    if (!mounted) return;
    if (ref.read(authControllerProvider).isSignedIn) {
      final router = ref.read(routerProvider);
      router.go('/home');
      router.push(route);
    } else {
      _pendingRoute = route;
    }
  }

  void _onForeground(String? title, String? body) {
    if (!mounted) return;
    ref.read(notificationsRevision.notifier).bump();
    final text = [title, body].whereType<String>().where((t) => t.isNotEmpty).join('\n');
    if (text.isEmpty) return;
    messengerKey.currentState
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text, maxLines: 3, overflow: TextOverflow.ellipsis)));
  }

  @override
  Widget build(BuildContext context) {
    final lang = ref.watch(localeControllerProvider);
    final router = ref.watch(routerProvider);

    ref.listen<AuthState>(authControllerProvider, (previous, next) {
      final pending = _pendingRoute;
      if (next.isSignedIn && pending != null) {
        _pendingRoute = null;
        WidgetsBinding.instance.addPostFrameCallback((_) => _openRoute(pending));
      }
    });

    return MaterialApp.router(
      title: 'Jan Sampark',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(lang),
      locale: lang.locale,
      supportedLocales: [for (final l in AppLang.values) l.locale],
      localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      scaffoldMessengerKey: messengerKey,
      routerConfig: router,
      builder: (context, child) {
        // Respect the system text size, within what the layouts are built for.
        final media = MediaQuery.of(context);
        return MediaQuery(
          data: media.copyWith(textScaler: media.textScaler.clamp(minScaleFactor: 1, maxScaleFactor: 1.3)),
          child: StringsScope(strings: S(lang), child: child ?? const SizedBox.shrink()),
        );
      },
    );
  }
}
