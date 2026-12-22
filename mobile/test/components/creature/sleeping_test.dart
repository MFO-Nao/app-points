import 'dart:ui';

import 'package:eclo/components/creature/creature_drawing.dart';
import 'package:eclo/components/creature/marks.dart';
import 'package:eclo/config/game.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/widgets.dart' show Matrix4;

/// Where [marks] reach once moved by [matrix], strokes included.
Rect? reach(List<Mark> marks, Matrix4 matrix) {
  Rect? all;
  void add(Rect? rect) {
    if (rect == null) return;
    all = all?.expandToInclude(rect) ?? rect;
  }

  Rect moved(Path path, [double inflate = 0]) =>
      path.transform(matrix.storage).getBounds().inflate(inflate * matrix.getMaxScaleOnAxis());

  for (final mark in marks) {
    switch (mark) {
      case Fill(:final path):
        add(moved(path));
      case Stroke(:final path, :final width):
        add(moved(path, width / 2));
      case Clipped(:final children) || Blink(:final children):
        add(reach(children, matrix));
      case Group(:final moves, :final children):
        final inner = matrix.clone();
        for (final move in moves) {
          switch (move) {
            case Translate(:final x, :final y):
              inner.translateByDouble(x, y, 0, 1);
            case Rotate(:final degrees):
              inner.rotateZ(degrees * 3.141592653589793 / 180);
            case Scale(:final x, :final y):
              inner.scaleByDouble(x, y, 1, 1);
          }
        }
        add(reach(children, inner));
    }
  }
  return all;
}

/// How many fills and strokes [marks] paint.
int count(List<Mark> marks) => marks.fold(
  0,
  (sum, mark) =>
      sum +
      switch (mark) {
        Fill() || Stroke() => 1,
        Clipped(:final children) ||
        Blink(:final children) ||
        Group(:final children) => count(children),
      },
);

/// How far above its start the highest « z » reaches: its place, its size and its rise.
const zRise = -29.0 - 23 - 14;

void main() {
  final hatched = stages.skip(1).toList();
  final neck = [
    for (final accessory in accessories)
      if (accessory.slot == 'neck') accessory.id,
  ];
  // What sits on the head or the face stays on while asleep.
  final head = [
    for (final accessory in accessories)
      if (accessory.slot != 'neck') accessory.id,
  ];

  test('every species lies asleep inside the frame, at every stage, wearing everything', () {
    for (final kind in species) {
      for (final stage in hatched) {
        final art = creatureArt(
          kind,
          stage,
          palettes.first,
          asleep: true,
          accessories: [for (final accessory in accessories) accessory.id],
        );
        expect(art.asleep, isTrue);
        final frame = Matrix4.identity()
          ..translateByDouble(frameWidth / 2 - art.shiftX, groundY, 0, 1)
          ..scaleByDouble(art.scale, art.scale, 1, 1);
        final box = reach(art.marks, frame)!;
        final where = '${kind.id} ${stage.id}';
        expect(box.left, greaterThanOrEqualTo(0), reason: where);
        expect(box.right, lessThanOrEqualTo(frameWidth), reason: where);
        expect(box.top, greaterThanOrEqualTo(0), reason: where);
        expect(box.bottom, lessThanOrEqualTo(frameHeight), reason: where);
        // Lying down: wider than tall, on the ground.
        expect(box.width, greaterThan(box.height), reason: where);
        expect(box.bottom, closeTo(groundY, 10), reason: where);
        final zzz = art.zzz!;
        expect(frameWidth / 2 + zzz.dx * art.scale, inInclusiveRange(0, frameWidth), reason: where);
        expect(groundY + zzz.dy * art.scale, inInclusiveRange(0, groundY), reason: where);
        // The highest « z », risen to its top, stays in the frame too.
        expect(groundY + (zzz.dy + zRise) * art.scale, greaterThanOrEqualTo(0), reason: where);
      }
    }
  });

  test(
    'asleep, a creature keeps what it wears on its head and hides what it wears on its neck',
    () {
      for (final kind in species) {
        for (final stage in hatched) {
          int marks(List<String> worn) => count(
            creatureArt(kind, stage, palettes.first, asleep: true, accessories: worn).marks,
          );
          final bare = marks(const []);
          final where = '${kind.id} ${stage.id}';
          for (final id in head) {
            expect(marks([id]), greaterThan(bare), reason: '$where $id');
          }
          for (final id in neck) {
            expect(marks([id]), bare, reason: '$where $id');
          }
        }
      }
    },
  );

  test('an egg never sleeps', () {
    for (final kind in species) {
      expect(creatureArt(kind, stages.first, palettes.first, asleep: true).asleep, isFalse);
    }
  });
}
