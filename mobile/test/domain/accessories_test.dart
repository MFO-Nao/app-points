import 'package:eclo/config/game.dart';
import 'package:eclo/domain/accessories.dart';
import 'package:flutter_test/flutter_test.dart';

const bow = Accessory('bow', 'Nœud', 60, 'forehead');
const hat = Accessory('hat', 'Bonnet', 100, 'head');
const cape = Accessory('cape', 'Cape', 550, 'neck');
// Given out of order on purpose: crossings come back by increasing threshold.
const list = [hat, bow, cape];

void main() {
  group('unlockedAccessories', () {
    test('unlocks an accessory from its threshold on', () {
      expect(unlockedAccessories(0, list), isEmpty);
      expect(unlockedAccessories(59, list), isEmpty);
      expect(unlockedAccessories(60, list), [bow]);
      expect(unlockedAccessories(100, list), [hat, bow]);
      expect(unlockedAccessories(10000, list), list);
      expect(unlockedAccessories(10000), accessories);
    });

    test('refuses a negative total', () {
      expect(() => unlockedAccessories(-10, list), throwsRangeError);
    });
  });

  group('accessoriesCrossed', () {
    test('returns the accessory whose threshold was just reached', () {
      expect(accessoriesCrossed(50, 60, list), [bow]);
      expect(accessoriesCrossed(59, 70, list), [bow]);
      expect(accessoriesCrossed(0, accessories.first.threshold), [accessories.first]);
    });

    test('returns nothing when no threshold is crossed, or the total goes down', () {
      expect(accessoriesCrossed(60, 70, list), isEmpty);
      expect(accessoriesCrossed(70, 70, list), isEmpty);
      expect(accessoriesCrossed(60, 50, list), isEmpty);
    });

    test('returns every accessory crossed at once, by increasing threshold', () {
      expect(accessoriesCrossed(0, 600, list), [bow, hat, cape]);
    });

    test('refuses negative totals', () {
      expect(() => accessoriesCrossed(-1, 60, list), throwsRangeError);
      expect(() => accessoriesCrossed(0, -60, list), throwsRangeError);
    });
  });
}
