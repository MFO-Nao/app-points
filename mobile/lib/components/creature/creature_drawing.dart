import 'dart:ui';

import '../../config/game.dart';
import 'drawing.dart';
import 'marks.dart';
import 'outfit.dart';
import 'sleeping.dart';
import 'species/dragon.dart';
import 'species/fawn.dart';
import 'species/feline.dart';

// What each species draws, and how it sits in the creature's frame (ADR 0036).

/// The frame every creature is drawn in, in drawing units: the feet stand on [groundY].
const frameWidth = 280.0;
const frameHeight = 260.0;
const groundY = 240.0;

/// The egg's scale in the frame.
const eggScale = 1.1;

class SpeciesDrawing {
  const SpeciesDrawing({
    required this.hatched,
    required this.head,
    required this.egg,
    required this.crackY,
    required this.crackWidth,
    required this.scales,
    required this.sleep,
    this.shiftX = 0,
  });

  /// The creature at a hatched stage, from 0 (baby) to 3 (adult); with `sleepingHead`, only its
  /// head, eyes closed.
  final List<Mark> Function(CreatureColors colors, int age, Outfit outfit, bool sleepingHead)
  hatched;

  /// The lying body at each hatched stage, asleep.
  final List<SleepShape> sleep;

  /// Where the head is at each hatched stage, for the accessories.
  final Head Function(int age) head;
  final List<Mark> Function(CreatureColors colors) egg;

  /// Where the crack runs across the egg about to hatch.
  final double crackY, crackWidth;

  /// The scale of each hatched stage in the frame, so each one fills it as well as the others.
  final List<double> scales;

  /// How far right of the middle the drawing's origin sits, for a creature longer behind.
  final double shiftX;
}

const speciesDrawings = {
  'feline': SpeciesDrawing(
    hatched: feline,
    head: felineHead,
    egg: felineEgg,
    crackY: -84,
    crackWidth: 30,
    scales: [0.78, 0.82, 0.86, 0.88],
    sleep: felineSleep,
  ),
  'dragon': SpeciesDrawing(
    hatched: dragon,
    head: dragonHead,
    egg: dragonEgg,
    crackY: -95,
    crackWidth: 25,
    scales: [0.78, 0.82, 0.86, 0.88],
    sleep: dragonSleep,
  ),
  'fawn': SpeciesDrawing(
    hatched: fawn,
    head: fawnHead,
    egg: fawnEgg,
    crackY: -86,
    crackWidth: 30,
    scales: [0.82, 0.84, 0.86, 0.87],
    sleep: fawnSleep,
    shiftX: 13,
  ),
};

/// A creature ready to paint: its marks, and where they sit in the frame.
class CreatureArt {
  const CreatureArt(this.marks, this.scale, this.shiftX, {this.zzz});
  final List<Mark> marks;
  final double scale;
  final double shiftX;

  /// Asleep, where the « z » rise from, in drawing units; null when awake.
  final Offset? zzz;

  /// Lying down, the creature draws its own long shadow.
  bool get asleep => zzz != null;
}

final _cache = <String, CreatureArt>{};

/// The drawing of [species] at [stage] in [palette], wearing [accessories] (ids); [cracked] only
/// shows on an egg, which wears nothing, and never sleeps: [asleep] lays the others on their belly. Built once for each combination: the paths never change.
CreatureArt creatureArt(
  Species species,
  Stage stage,
  Palette palette, {
  bool cracked = false,
  List<String> accessories = const [],
  bool asleep = false,
}) {
  final index = stages.indexOf(stage);
  if (index == -1) throw ArgumentError('The stage ${stage.id} is not a stage of the game');
  final age = index - 1;
  final egg = age < 0;
  final key =
      '${species.id}/${stage.id}/${palette.id}/${egg && cracked}/${egg ? '' : accessories.join(',')}'
      '/${!egg && asleep}';
  return _cache.putIfAbsent(key, () {
    final drawing = speciesDrawings[species.id];
    if (drawing == null) throw ArgumentError('No drawing for the species ${species.id}');
    if (age >= drawing.scales.length) throw ArgumentError('No drawing for the stage ${stage.id}');
    final colors = CreatureColors(palette);
    if (!egg) {
      final head = drawing.head(age);
      final outfit = outfitOf(accessories, head);
      if (asleep) {
        final (:marks, :zzz) = sleepingPose(
          species.id,
          colors,
          drawing.sleep[age],
          head,
          drawing.hatched(colors, age, outfit, true),
        );
        return CreatureArt(marks, drawing.scales[age], 0, zzz: zzz);
      }
      return CreatureArt(
        drawing.hatched(colors, age, outfit, false),
        drawing.scales[age],
        drawing.shiftX,
      );
    }
    return CreatureArt(
      [...drawing.egg(colors), if (cracked) ...crack(colors, drawing.crackY, drawing.crackWidth)],
      eggScale,
      0,
    );
  });
}
