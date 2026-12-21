import 'package:eclo/config/game.dart';
import 'package:eclo/domain/progress.dart';
import 'package:flutter_test/flutter_test.dart';

// Values of a test game, so the rules hold whatever game.dart says.
const testStages = [
  Stage('egg', 'Œuf', 0),
  Stage('baby', 'Bébé', 10),
  Stage('adult', 'Adulte', 40),
];

void main() {
  group('stageFor', () {
    test('is the highest stage whose threshold the total reaches', () {
      expect(stageFor(0, testStages).id, 'egg');
      expect(stageFor(9, testStages).id, 'egg');
      expect(stageFor(10, testStages).id, 'baby');
      expect(stageFor(1000, testStages).id, 'adult');
    });

    test('uses the game stages by default', () {
      expect(stageFor(0), stages.first);
      expect(stageFor(stages.last.threshold), stages.last);
    });

    test('refuses a negative total, or one below every stage', () {
      expect(() => stageFor(-1, testStages), throwsRangeError);
      expect(() => stageFor(5, const [Stage('late', 'Tard', 10)]), throwsRangeError);
    });
  });

  group('progressFor', () {
    test('starts empty, fills the gauge, and starts again on a threshold', () {
      final start = progressFor(0, testStages);
      expect(
        (start.stage.id, start.next?.id, start.pointsToNext, start.ratio),
        ('egg', 'baby', 10, 0),
      );
      final mid = progressFor(25, testStages);
      expect((mid.stage.id, mid.pointsToNext, mid.ratio), ('baby', 15, 0.5));
      expect(progressFor(10, testStages).ratio, 0);
    });

    test('is full with nothing left at the last stage', () {
      final end = progressFor(50, testStages);
      expect((end.stage.id, end.next, end.pointsToNext, end.ratio), ('adult', null, 0, 1));
      expect(progressFor(stages.last.threshold).next, isNull);
    });
  });

  group('isAboutToHatch', () {
    test('cracks the egg from the crack ratio on, until it hatches', () {
      expect(isAboutToHatch(4, testStages, 0.5), isFalse);
      expect(isAboutToHatch(5, testStages, 0.5), isTrue);
      expect(isAboutToHatch(9, testStages, 0.5), isTrue);
      expect(isAboutToHatch(10, testStages, 0.5), isFalse);
      expect(isAboutToHatch(45, testStages, 0.5), isFalse);
    });

    test('uses the game stages and crack ratio by default', () {
      final hatching = stages[1].threshold;
      expect(isAboutToHatch(0), isFalse);
      expect(isAboutToHatch(hatching - 1), isTrue);
      expect(isAboutToHatch(hatching), isFalse);
    });

    test('never cracks a creature with a single stage', () {
      expect(isAboutToHatch(100, const [Stage('egg', 'Œuf', 0)], 0.5), isFalse);
    });

    test('refuses a crack ratio outside 0 to 1, or an invalid total', () {
      for (final ratio in [0.0, 1.0, -0.5, 2.0, double.nan]) {
        expect(() => isAboutToHatch(5, testStages, ratio), throwsRangeError);
      }
      expect(() => isAboutToHatch(-1, testStages, 0.5), throwsRangeError);
    });
  });

  group('stagesToCelebrate', () {
    List<String> celebrated(int before, int after, [List<Stage> list = testStages]) =>
        stagesToCelebrate(before, after, list).map((stage) => stage.id).toList();

    test('is empty when no threshold is crossed, or when the total goes down', () {
      expect(celebrated(0, 5), isEmpty);
      expect(celebrated(10, 20), isEmpty);
      expect(celebrated(50, 60), isEmpty);
      expect(celebrated(8, 8), isEmpty);
      expect(celebrated(10, 5), isEmpty);
    });

    test('returns the stage reached right on its threshold', () {
      expect(celebrated(5, 10), ['baby']);
      expect(celebrated(30, 40), ['adult']);
    });

    test('starts with the hatching when an egg goes past the baby stage at once', () {
      expect(celebrated(0, 45), ['baby', 'adult']);
    });

    test('returns only the highest stage when a hatched creature skips one', () {
      const longer = [...testStages, Stage('giant', 'Géant', 80)];
      expect(celebrated(10, 100, longer), ['giant']);
    });

    test('uses the game stages by default, and refuses a negative total', () {
      expect(stagesToCelebrate(0, stages[1].threshold), [stages[1]]);
      expect(() => celebrated(-1, 5), throwsRangeError);
    });
  });
}
