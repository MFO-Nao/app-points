import 'package:eclo/domain/child.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('normalizes a first name: trimmed, one space between words', () {
    expect(normalizeFirstName('  Léa   Rose \n'), 'Léa Rose');
  });

  test('accepts 1 to 30 characters once normalized, counted as characters', () {
    expect(isFirstName('Léa'), isTrue);
    expect(isFirstName('   '), isFalse);
    expect(isFirstName(''), isFalse);
    expect(isFirstName('a' * firstNameMaxLength), isTrue);
    expect(isFirstName('a' * (firstNameMaxLength + 1)), isFalse);
    expect(isFirstName('${'a' * firstNameMaxLength}   '), isTrue);
    // Each emoji is one character, though two code units.
    expect(isFirstName('😀' * firstNameMaxLength), isTrue);
  });
}
