import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/account_api.dart';

/// State carried between the phone, code and registration screens.
class LoginFlowState {
  const LoginFlowState({
    this.phone = '',
    this.phoneDisplay = '',
    this.devCode,
    this.resendAt,
    this.registrationToken,
  });

  /// Ten digits, as typed (the server adds 91).
  final String phone;

  /// "+91 98765 43210", from the server.
  final String phoneDisplay;

  /// Demo servers return the code so the app can be shown without SMS.
  final String? devCode;
  final DateTime? resendAt;

  /// Proof of a verified number, valid for 20 minutes, used to register.
  final String? registrationToken;
}

class LoginFlow extends Notifier<LoginFlowState> {
  @override
  LoginFlowState build() => const LoginFlowState();

  void codeSent(String phone, OtpRequestResult result) {
    state = LoginFlowState(
      phone: phone,
      phoneDisplay: result.phoneDisplay.isEmpty ? '+91 $phone' : result.phoneDisplay,
      devCode: result.devCode,
      resendAt: DateTime.now().add(Duration(seconds: result.resendAfterSeconds)),
    );
  }

  void registrationRequired(String token) {
    state = LoginFlowState(
      phone: state.phone,
      phoneDisplay: state.phoneDisplay,
      devCode: state.devCode,
      resendAt: state.resendAt,
      registrationToken: token,
    );
  }

  void reset() => state = const LoginFlowState();
}

final loginFlowProvider = NotifierProvider<LoginFlow, LoginFlowState>(LoginFlow.new);
