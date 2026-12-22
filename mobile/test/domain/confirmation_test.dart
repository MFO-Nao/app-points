import 'package:eclo/domain/confirmation.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('the word confirms in any case, spaces around it ignored', () {
    expect(isConfirmedBy('EFFACER', 'EFFACER'), isTrue);
    expect(isConfirmedBy('EFFACER', '  effacer '), isTrue);
    expect(isConfirmedBy('EFFACER', 'Effacé'), isFalse);
    expect(isConfirmedBy('EFFACER', ''), isFalse);
    expect(isConfirmedBy('SUPPRIMER', 'EFFACER'), isFalse);
  });
}
