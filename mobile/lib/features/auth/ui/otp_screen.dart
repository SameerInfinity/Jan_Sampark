import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/auth/auth_controller.dart';
import '../../../core/l10n/strings.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.dart';
import '../../../core/utils/json.dart';
import '../../../core/widgets/app_bar.dart';
import '../../../core/widgets/states.dart';
import '../data/login_flow.dart';

/// Sign in, step 2: the six-digit code.
class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key});

  @override
  ConsumerState<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends ConsumerState<OtpScreen> {
  static const int _length = 6;

  final _code = TextEditingController();
  final _focus = FocusNode();
  Timer? _ticker;
  int _secondsLeft = 0;
  bool _busy = false;
  bool _resending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _code.addListener(_onChanged);
    _focus.addListener(_onFocus);
    _startTicker();
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _code.removeListener(_onChanged);
    _focus.removeListener(_onFocus);
    _code.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _onFocus() => setState(() {});

  void _onChanged() {
    setState(() {
      if (_error != null && _code.text.isNotEmpty) _error = null;
    });
    if (_code.text.length == _length && !_busy) _verify();
  }

  void _startTicker() {
    _ticker?.cancel();
    _updateSeconds();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(_updateSeconds);
      if (_secondsLeft <= 0) _ticker?.cancel();
    });
  }

  void _updateSeconds() {
    final at = ref.read(loginFlowProvider).resendAt;
    final left = at == null ? 0 : at.difference(DateTime.now()).inSeconds;
    _secondsLeft = left < 0 ? 0 : left;
  }

  Future<void> _verify() async {
    final s = S.of(context);
    final flow = ref.read(loginFlowProvider);
    final code = _code.text;
    if (code.length != _length) {
      setState(() => _error = s.errCodeIncomplete);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final outcome = await ref.read(authControllerProvider.notifier).verifyOtp(flow.phone, code);
      if (!mounted) return;
      final token = outcome.registrationToken;
      if (token != null) {
        ref.read(loginFlowProvider.notifier).registrationRequired(token);
        context.go('/register');
      }
      // When signed in, the router moves to the home screen on its own.
    } on ApiException catch (e) {
      if (!mounted) return;
      _code.clear();
      setState(() => _error = _otpError(s, e));
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = s.errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String _otpError(S s, ApiException e) {
    if (e.code == 'OTP_INVALID') {
      final left = intOrNull(e.details['attemptsLeft']);
      return left == null ? s.errCodeWrong : s.errCodeWrongLeft(left);
    }
    return s.errorText(e);
  }

  Future<void> _resend() async {
    final s = S.of(context);
    final phone = ref.read(loginFlowProvider).phone;
    setState(() {
      _resending = true;
      _error = null;
    });
    try {
      final result = await ref.read(authControllerProvider.notifier).requestOtp(phone);
      if (!mounted) return;
      ref.read(loginFlowProvider.notifier).codeSent(phone, result);
      _code.clear();
      _startTicker();
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(s.codeResent)));
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = s.errorText(e));
    } finally {
      if (mounted) setState(() => _resending = false);
    }
  }

  void _fillDemo(String code) {
    _code.text = code;
    _code.selection = TextSelection.collapsed(offset: code.length);
  }

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    final flow = ref.watch(loginFlowProvider);
    final demo = flow.devCode;
    final error = _error;

    return Scaffold(
      appBar: buildAppBar(context, bordered: false),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(Space.page, Space.sm, Space.page, Space.x4),
          children: [
            Text(s.enterCodeTitle, style: theme.headlineSmall),
            const SizedBox(height: Space.sm),
            Text.rich(
              TextSpan(
                text: s.codeSentTo,
                style: theme.bodyMedium?.copyWith(color: AppColors.text2),
                children: [
                  const TextSpan(text: ' '),
                  TextSpan(
                    text: flow.phoneDisplay,
                    style: theme.bodyMedium?.copyWith(color: AppColors.text, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton(
                onPressed: _busy ? null : () => context.pop(),
                style: TextButton.styleFrom(padding: EdgeInsets.zero, minimumSize: const Size(0, 40)),
                child: Text(s.changeNumber),
              ),
            ),
            const SizedBox(height: Space.lg),
            _CodeBoxes(
              controller: _code,
              focusNode: _focus,
              length: _length,
              enabled: !_busy,
              hasError: error != null,
            ),
            if (error != null) InlineError(error),
            const SizedBox(height: Space.lg),
            SizedBox(
              height: kTouch,
              child: _busy
                  ? Row(
                      children: [
                        const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                        const SizedBox(width: Space.md),
                        Text(s.verifying, style: theme.bodyMedium?.copyWith(color: AppColors.text2)),
                      ],
                    )
                  : Row(
                      children: [
                        Expanded(
                          child: Text(
                            _secondsLeft > 0 ? s.resendIn(_secondsLeft) : s.didNotGetCode,
                            style: theme.bodyMedium?.copyWith(
                              color: AppColors.text2,
                              fontFeatures: tabular,
                            ),
                          ),
                        ),
                        TextButton(
                          onPressed: _secondsLeft > 0 || _resending ? null : _resend,
                          child: Text(s.resendCode),
                        ),
                      ],
                    ),
            ),
            if (demo != null) ...[
              const SizedBox(height: Space.xl),
              _DemoCode(code: demo, onUse: _busy ? null : () => _fillDemo(demo)),
            ],
          ],
        ),
      ),
    );
  }
}

/// One text field drawn as six boxes. The real field sits underneath with
/// invisible text, so paste, SMS autofill and the system keyboard all work.
class _CodeBoxes extends StatelessWidget {
  const _CodeBoxes({
    required this.controller,
    required this.focusNode,
    required this.length,
    required this.enabled,
    required this.hasError,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final int length;
  final bool enabled;
  final bool hasError;

  @override
  Widget build(BuildContext context) {
    final text = controller.text;
    final focused = focusNode.hasFocus;
    return SizedBox(
      height: 60,
      child: Stack(
        children: [
          Positioned.fill(
            child: TextField(
              controller: controller,
              focusNode: focusNode,
              enabled: enabled,
              autofocus: true,
              keyboardType: TextInputType.number,
              textInputAction: TextInputAction.done,
              autofillHints: const [AutofillHints.oneTimeCode],
              inputFormatters: [
                FilteringTextInputFormatter.digitsOnly,
                LengthLimitingTextInputFormatter(length),
              ],
              showCursor: false,
              enableInteractiveSelection: false,
              cursorColor: const Color(0x00000000),
              style: const TextStyle(color: Color(0x00000000), fontSize: 1, height: 1),
              decoration: const InputDecoration.collapsed(hintText: ''),
            ),
          ),
          IgnorePointer(
            child: Row(
              children: [
                for (var i = 0; i < length; i++) ...[
                  if (i > 0) const SizedBox(width: Space.sm),
                  Expanded(
                    child: _Box(
                      digit: i < text.length ? text[i] : '',
                      active: focused && enabled && (i == text.length || (i == length - 1 && text.length == length)),
                      hasError: hasError,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Box extends StatelessWidget {
  const _Box({required this.digit, required this.active, required this.hasError});

  final String digit;
  final bool active;
  final bool hasError;

  @override
  Widget build(BuildContext context) {
    final Color border;
    if (hasError) {
      border = AppColors.danger;
    } else if (active) {
      border = AppColors.accent;
    } else if (digit.isNotEmpty) {
      border = AppColors.text3;
    } else {
      border = AppColors.outlineStrong;
    }
    return AnimatedContainer(
      duration: Motion.fast,
      curve: Motion.ease,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(Radii.control),
        border: Border.all(color: border, width: active ? 1.5 : 1),
      ),
      child: Text(digit, style: AppType.mono(size: 24, weight: FontWeight.w500, color: AppColors.text)),
    );
  }
}

/// On demo servers the code is shown here instead of being sent by SMS.
class _DemoCode extends StatelessWidget {
  const _DemoCode({required this.code, required this.onUse});

  final String code;
  final VoidCallback? onUse;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final theme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.fromLTRB(Space.lg, Space.sm, Space.sm, Space.sm),
      decoration: BoxDecoration(
        color: AppColors.raised,
        borderRadius: BorderRadius.circular(Radii.control),
      ),
      child: Row(
        children: [
          const Icon(Icons.science_outlined, size: 18, color: AppColors.text3),
          const SizedBox(width: Space.md),
          Expanded(
            child: Text.rich(
              TextSpan(
                text: '${s.demoCode}  ',
                style: theme.bodyMedium?.copyWith(color: AppColors.text2),
                children: [
                  TextSpan(text: code, style: AppType.mono(size: 15, weight: FontWeight.w500, color: AppColors.text)),
                ],
              ),
            ),
          ),
          TextButton(onPressed: onUse, child: Text(s.useCode)),
        ],
      ),
    );
  }
}
