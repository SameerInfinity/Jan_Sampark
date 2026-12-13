// Unit tests for the pieces that need no device or server.
//
// The file keeps the name `flutter create` uses so that tool/setup does not
// add its counter-app sample test, which would not compile against this app.

import 'package:flutter_test/flutter_test.dart';
import 'package:jan_sampark/core/api/api_exception.dart';
import 'package:jan_sampark/core/l10n/app_lang.dart';
import 'package:jan_sampark/core/l10n/strings.dart';
import 'package:jan_sampark/core/utils/validators.dart';

void main() {
  group('Valid.indianMobile', () {
    test('accepts common ways of writing a number', () {
      expect(Valid.indianMobile('9876543210'), '9876543210');
      expect(Valid.indianMobile('+91 98765 43210'), '9876543210');
      expect(Valid.indianMobile('09876543210'), '9876543210');
    });

    test('rejects numbers that cannot be Indian mobiles', () {
      expect(Valid.indianMobile('5876543210'), isNull);
      expect(Valid.indianMobile('98765'), isNull);
    });
  });

  test('Valid.docket matches server reference numbers', () {
    expect(Valid.docket('GRV-2026-000421'), isTrue);
    expect(Valid.docket('grv-2026-000421'), isTrue);
    expect(Valid.docket('2026-000421'), isFalse);
  });

  group('strings', () {
    test('every language has its own text', () {
      const en = S(AppLang.en);
      const hi = S(AppLang.hi);
      const mr = S(AppLang.mr);
      expect(en.complaint, 'Complaint');
      expect(hi.complaint, 'शिकायत');
      expect(mr.complaint, 'तक्रार');
      expect(mr.complaintStatus('RESOLVED'), 'निकाली निघाली');
    });

    test('error codes map to app text, unknown codes fall back', () {
      const mr = S(AppLang.mr);
      const en = S(AppLang.en);
      final network = ApiException(code: 'NETWORK', message: 'Could not reach the server');
      final unknown = ApiException(code: 'SOMETHING_NEW', message: 'Server says no', status: 409);
      expect(mr.errorText(network), isNot(network.message));
      expect(en.errorText(unknown), 'Server says no');
      expect(mr.errorText(unknown), isNot('Server says no'));
    });
  });
}
