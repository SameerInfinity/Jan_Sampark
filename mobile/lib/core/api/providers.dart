import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/token_store.dart';
import '../l10n/locale_controller.dart';
import 'api_client.dart';

final tokenStoreProvider = Provider<TokenStore>((ref) => TokenStore());

final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(
    tokens: ref.watch(tokenStoreProvider),
    // Read at request time so a language change applies to the next call.
    language: () => ref.read(localeControllerProvider).code,
    onSessionExpired: () => ref.read(authControllerProvider.notifier).handleSessionExpired(),
  );
});
