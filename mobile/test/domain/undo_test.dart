import 'package:eclo/domain/undo.dart';
import 'package:flutter_test/flutter_test.dart';

final given = DateTime.utc(2026, 12, 9, 14);
DateTime at(int seconds) => given.add(Duration(seconds: seconds));

void main() {
  group('undoTimeLeft', () {
    test('counts down the window, then stays at zero', () {
      expect(undoTimeLeft(given, at(0), 5), const Duration(minutes: 5));
      expect(undoTimeLeft(given, at(60), 5), const Duration(minutes: 4));
      expect(undoTimeLeft(given, at(5 * 60), 5), Duration.zero);
      expect(undoTimeLeft(given, at(10 * 60), 5), Duration.zero);
    });

    test('gives a point dated in the future the full window only', () {
      expect(undoTimeLeft(given, at(-30), 5), const Duration(minutes: 5));
    });

    test('refuses a window that is not a positive number of minutes', () {
      expect(() => undoTimeLeft(given, at(0), 0), throwsRangeError);
      expect(() => undoTimeLeft(given, at(0), -5), throwsRangeError);
    });
  });

  test('canUndo allows undoing until the window is over, not after', () {
    expect(canUndo(given, at(0), 5), isTrue);
    expect(canUndo(given, at(5 * 60 - 1), 5), isTrue);
    expect(canUndo(given, at(5 * 60), 5), isFalse);
  });
}
