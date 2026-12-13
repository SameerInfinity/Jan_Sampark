import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/locale_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/brand.dart';
import '../../../core/widgets/buttons.dart';
import '../../../core/widgets/form_fields.dart';
import '../../../core/widgets/scroll_fill.dart';
import '../../../core/widgets/states.dart';
import '../../profile/ui/language_sheet.dart';
import '../data/login_flow.dart';

/// Sign in, step 1: mobile number.
class PhoneScreen extends ConsumerStatefulWidget {
  const PhoneScreen({super.key});

  @override
  ConsumerState<PhoneScreen> createState() => _PhoneScreenState();
}

class _PhoneScreenState extends ConsumerState<PhoneScreen> {
  final _phone = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final previous = ref.read(loginFlowProvider).phone;
    if (previous.isNotEmpty) _phone.text = previous;
  }

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final s = S.of(context);
    final phone = Valid.indianMobile(_phone.text);
    if (phone == null) {
      setState(() => _error = s.errPhoneInvalid);
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await ref.read(authControllerProvider.notifier).requestOtp(phone);
      if (!mounted) return;
      ref.read(loginFlowProvider.notifier).codeSent(phone, result);
      context.push('/login/otp');
    } on ApiException catch (e) {
      if (!mounted) return;
      final flow = ref.read(loginFlowProvider);
      if (e.code == 'OTP_RESEND_TOO_SOON' && flow.phone == phone && flow.resendAt != null) {
        // A code for this number went out under a minute ago and still works.
        context.push('/login/otp');
      } else {
        setState(() => _error = s.errorText(e));
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final lang = ref.watch(localeControllerProvider);
    final error = _error;

    return Scaffold(
      body: SafeArea(
        child: ScrollFill(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.lg, Space.page, Space.page),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Wordmark(),
                  const Spacer(),
                  TextButton.icon(
                    onPressed: () => showLanguageSheet(context),
                    style: TextButton.styleFrom(foregroundColor: AppColors.text2),
                    icon: const Icon(Icons.translate, size: 18),
                    label: Text(lang.nativeName),
                  ),
                ],
              ),
              const Spacer(),
              const SizedBox(height: Space.x4),
              Text(s.signInTitle, style: theme.headlineSmall),
              const SizedBox(height: Space.sm),
              Text(s.signInBody, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
              const SizedBox(height: Space.xxl),
              LabeledField(
                label: s.mobileNumber,
                child: TextField(
                  controller: _phone,
                  keyboardType: TextInputType.phone,
                  textInputAction: TextInputAction.done,
                  autofillHints: const [AutofillHints.telephoneNumberNational],
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(10),
                  ],
                  style: theme.bodyLarge?.copyWith(fontSize: 18, letterSpacing: 0.5),
                  onChanged: (_) {
                    if (_error != null) setState(() => _error = null);
                  },
                  onSubmitted: (_) => _submit(),
                  decoration: fieldDecoration(context, hint: '98765 43210', prefixText: '+91  '),
                ),
              ),
              if (error != null) InlineError(error),
              const SizedBox(height: Space.xl),
              BusyButton(label: s.getCode, busy: _busy, onPressed: _submit),
              const SizedBox(height: Space.md),
              Text(s.newUserHint, style: theme.bodySmall?.copyWith(color: AppColors.text3)),
              const Spacer(flex: 2),
              const SizedBox(height: Space.x3),
              Center(
                child: TextButton(
                  onPressed: () => context.push('/about'),
                  style: TextButton.styleFrom(foregroundColor: AppColors.text2),
                  child: Text(s.aboutApp),
                ),
              ),
              const DeveloperCredit(),
            ],
          ),
        ),
      ),
    );
  }
}
