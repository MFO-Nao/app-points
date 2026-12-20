import 'package:eclo/domain/family.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('a code is uppercased, without spaces or dashes', () {
    expect(normalizeFamilyCode(' abc 23-4 '), 'ABC234');
    expect(normalizeFamilyCode('ABC234'), 'ABC234');
  });

  for (final code in ['ABC234', 'abc234', 'abc 234', 'ab-c2-34', 'ZZZZZZ']) {
    test('accepts "$code"', () => expect(isFamilyCode(code), isTrue));
  }

  for (final code in ['', 'ABC23', 'ABC2345', 'ABC0O1', 'ABCIL2', 'ABC23!', 'ÀBC234']) {
    test('refuses "$code"', () => expect(isFamilyCode(code), isFalse));
  }

  test('the alphabet has no look-alike characters and a family has two parents', () {
    for (final char in ['0', 'O', '1', 'I', 'L']) {
      expect(familyCodeAlphabet.contains(char), isFalse);
    }
    expect(familyCodeAlphabet, hasLength(31));
    expect(familyCodeLength, 6);
    expect(maxParentsPerFamily, 2);
  });
}
