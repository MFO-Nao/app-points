import 'package:eclo/config/game.dart';
import 'package:eclo/domain/wardrobe.dart';
import 'package:flutter_test/flutter_test.dart';

const bow = Accessory('bow', 'Nœud', 60, 'forehead');
const glasses = Accessory('glasses', 'Lunettes', 100, 'eyes');
const beanie = Accessory('beanie', 'Bonnet', 200, 'head');
const flower = Accessory('flower', 'Fleur', 280, 'forehead');
const crown = Accessory('crown', 'Couronne', 650, 'head');
const list = [bow, glasses, beanie, flower, crown];
const slotList = [
  Slot('head', 'Tête'),
  Slot('eyes', 'Yeux'),
  Slot('neck', 'Cou'),
  Slot('forehead', 'Front'),
];

void main() {
  group('wornAccessories', () {
    test('wears what is chosen and unlocked, in the order of the game', () {
      expect(wornAccessories(['glasses', 'bow'], 150, list), [bow, glasses]);
      expect(wornAccessories(['glasses', 'bow'], 60, list), [bow]);
      expect(wornAccessories([], 1000, list), isEmpty);
      expect(wornAccessories(['bow'], 1000), [accessories.firstWhere((a) => a.id == 'bow')]);
    });

    test('drops unknown ids, and keeps the last one of a slot', () {
      expect(wornAccessories(['cape', 'bow'], 1000, list), [bow]);
      expect(wornAccessories(['bow', 'flower'], 1000, list), [flower]);
    });
  });

  group('toggleAccessory', () {
    test('puts an accessory on, in place of the other one of its slot', () {
      expect(toggleAccessory([], 'bow', list), ['bow']);
      expect(toggleAccessory(['bow', 'glasses'], 'flower', list), ['glasses', 'flower']);
      expect(toggleAccessory(['beanie'], 'crown'), ['crown']);
    });

    test('takes a chosen accessory off, and ignores an unknown one', () {
      expect(toggleAccessory(['bow', 'glasses'], 'bow', list), ['glasses']);
      expect(toggleAccessory(['bow', 'cape'], 'cape', list), ['bow']);
    });
  });

  test('wardrobeSlots shows the unlocked accessories of each slot, without empty slots', () {
    final groups = wardrobeSlots(300, slotList, list);
    expect(groups.map((g) => g.slot.id), ['head', 'eyes', 'forehead']);
    expect(groups.last.accessories, [bow, flower]);
    expect(wardrobeSlots(0, slotList, list), isEmpty);
    expect(wardrobeSlots(100000).length, slots.length);
  });

  test('accessoriesCountText', () {
    expect(accessoriesCountText(0), '0 accessoire');
    expect(accessoriesCountText(1), '1 accessoire');
    expect(accessoriesCountText(3), '3 accessoires');
  });

  test('hasNewAccessories tells what is new since the wardrobe was last opened', () {
    expect(hasNewAccessories(0, null), isFalse);
    expect(hasNewAccessories(1, null), isTrue);
    expect(hasNewAccessories(2, 2), isFalse);
    expect(hasNewAccessories(3, 2), isTrue);
    expect(hasNewAccessories(1, 2), isFalse);
  });
}
