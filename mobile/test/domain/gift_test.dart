import 'package:eclo/domain/gift.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('gives from 1 point to the maximum', () {
    expect(isGiftPoints(1, 50), isTrue);
    expect(isGiftPoints(50, 50), isTrue);
    expect(isGiftPoints(0, 50), isFalse);
    expect(isGiftPoints(-3, 50), isFalse);
    expect(isGiftPoints(51, 50), isFalse);
  });

  test('normalizes a reason: trimmed, one space between words', () {
    expect(normalizeReason('  a mis   la\ntable '), 'a mis la table');
  });

  test('accepts 1 to 60 characters once normalized, counted as characters', () {
    expect(isReason('a mis la table'), isTrue);
    expect(isReason('   '), isFalse);
    expect(isReason(''), isFalse);
    expect(isReason('a' * reasonMaxLength), isTrue);
    expect(isReason('a' * (reasonMaxLength + 1)), isFalse);
    expect(isReason('${'a' * reasonMaxLength}  '), isTrue);
    // Each emoji is one character, though two code units.
    expect(isReason('👍' * reasonMaxLength), isTrue);
  });
}
