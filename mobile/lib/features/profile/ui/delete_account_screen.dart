import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/account_api.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/dialogs.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/section.dart';
import '../../../core/widgets/states.dart';

/// Account deletion: what is erased, what the office keeps and why, then a
/// typed confirmation.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({super.key});

  @override
  ConsumerState<DeleteAccountScreen> createState() => _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen> {
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _confirm.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    final s = S.of(context);
    // Read before the await: once the server has deleted the account, the
    // local session must be cleared even if this screen has been closed.
    final auth = ref.read(authControllerProvider.notifier);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(meApiProvider).deleteAccount();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = s.errorText(e);
      });
      return;
    }
    if (mounted) showSnack(context, s.accountDeleted);
    // Signs out; the router returns to the sign-in screen.
    await auth.accountDeleted();
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final ready = _confirm.text.trim() == 'DELETE';
    final error = _error;
    return Scaffold(
      appBar: buildAppBar(context, title: s.deleteAccount, bordered: true),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.xl, Space.page, Space.x5),
          children: [
            Text(s.deleteIntro, style: theme.bodyLarge),
            TextBlock(title: s.deleteErasedTitle, child: BulletList(items: s.deleteErasedItems)),
            TextBlock(title: s.deleteKeptTitle, child: BulletList(items: s.deleteKeptItems)),
            const SizedBox(height: Space.xxl),
            LabeledField(
              label: s.typeDeleteToConfirm,
              child: TextField(
                controller: _confirm,
                autocorrect: false,
                enableSuggestions: false,
                textCapitalization: TextCapitalization.characters,
                style: AppType.mono(size: 16, color: AppColors.text),
                decoration: fieldDecoration(context, hint: 'DELETE'),
              ),
            ),
            if (error != null) InlineError(error),
            const SizedBox(height: Space.xl),
            BusyButton(
              label: s.deleteMyAccount,
              destructive: true,
              busy: _busy,
              onPressed: ready ? _delete : null,
            ),
          ],
        ),
      ),
    );
  }
}
