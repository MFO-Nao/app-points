import 'package:eclo/domain/auth.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('e-mail', () {
    test('is trimmed and lowercased', () {
      expect(normalizeEmail('  Parent@Example.COM '), 'parent@example.com');
    });

    for (final email in ['parent@example.com', ' Parent@Example.fr ']) {
      test('accepts "$email"', () => expect(isEmail(email), isTrue));
    }

    for (final email in [
      '',
      'parent',
      'parent@',
      'parent@example',
      'pa rent@example.com',
      '@example.com',
    ]) {
      test('refuses "$email"', () => expect(isEmail(email), isFalse));
    }
  });

  group('code', () {
    test('drops spaces', () {
      expect(normalizeCode(' 123 456 '), '123456');
    });

    for (final code in ['123456', '123 456', '000000']) {
      test('accepts "$code"', () => expect(isSixDigitCode(code), isTrue));
    }

    for (final code in ['', '12345', '1234567', '12345a', 'abcdef']) {
      test('refuses "$code"', () => expect(isSixDigitCode(code), isFalse));
    }
  });
}
