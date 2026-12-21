import 'package:eclo/components/creature/creature.dart';
import 'package:eclo/components/creature/creature_drawing.dart';
import 'package:eclo/components/creature/drawing.dart';
import 'package:eclo/config/game.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

final egg = stages.first;

void main() {
  group('creatureLabel', () {
    test('tells only the kind of egg before hatching, never the species', () {
      for (final kind in species) {
        final label = creatureLabel(kind, egg, palettes.first);
        expect(label, contains(kind.eggLabel.toLowerCase()));
        expect(label, isNot(contains(kind.label.toLowerCase())));
        expect(label, contains(palettes.first.label.toLowerCase()));
        expect(label, contains(egg.label.toLowerCase()));
      }
    });

    test('tells the species and the stage once hatched', () {
      final label = creatureLabel(species.first, stages.last, palettes.last);
      expect(
        label,
        'Créature ${palettes.last.label.toLowerCase()}, stade ${stages.last.label.toLowerCase()}, '
        '${species.first.label.toLowerCase()}',
      );
    });

    test('tells what a hatched creature wears, in the order of the game, and an egg nothing', () {
      final worn = [accessories[2].id, accessories[0].id];
      expect(
        creatureLabel(species.first, stages.last, palettes.first, accessories: worn),
        endsWith(
          ', avec ${accessories[0].label.toLowerCase()}, ${accessories[2].label.toLowerCase()}',
        ),
      );
      expect(
        creatureLabel(species.first, egg, palettes.first, accessories: worn),
        creatureLabel(species.first, egg, palettes.first),
      );
    });

    test('tells an egg is about to hatch, and only an egg', () {
      expect(
        creatureLabel(species.first, egg, palettes.first, cracked: true),
        endsWith(', œuf qui va bientôt éclore'),
      );
      expect(
        creatureLabel(species.first, stages.last, palettes.first, cracked: true),
        isNot(contains('éclore')),
      );
    });
  });

  group('creatureArt', () {
    test('an egg wears nothing, a hatched creature its outfit', () {
      final worn = [accessories.first.id];
      expect(
        creatureArt(species.first, egg, palettes.first, accessories: worn),
        same(creatureArt(species.first, egg, palettes.first)),
      );
      final dressed = creatureArt(species.first, stages.last, palettes.first, accessories: worn);
      final bare = creatureArt(species.first, stages.last, palettes.first);
      expect(dressed.marks.length, greaterThan(bare.marks.length));
    });

    test('has a drawing for every species and hatched stage of the game', () {
      for (final kind in species) {
        expect(speciesDrawings[kind.id]?.scales, hasLength(stages.length - 1));
      }
    });

    test('builds each creature once, and a crack only on an egg', () {
      final cracked = creatureArt(species.first, egg, palettes.first, cracked: true);
      expect(creatureArt(species.first, egg, palettes.first, cracked: true), same(cracked));
      expect(creatureArt(species.first, egg, palettes.first), isNot(same(cracked)));
      expect(
        cracked.marks,
        hasLength(creatureArt(species.first, egg, palettes.first).marks.length + 2),
      );
      expect(
        creatureArt(species.first, stages.last, palettes.first, cracked: true),
        same(creatureArt(species.first, stages.last, palettes.first)),
      );
    });

    test('refuses a species or a stage it has no drawing for', () {
      const unknown = Species(
        id: 'unknown',
        label: 'Inconnu',
        eggLabel: 'Œuf',
        reveal: '',
        food: 'fish',
      );
      expect(() => creatureArt(unknown, egg, palettes.first), throwsArgumentError);
      expect(
        () => creatureArt(species.first, const Stage('extra', 'Extra', 9999), palettes.first),
        throwsArgumentError,
      );
    });
  });

  test('reads its colours from the palette', () {
    final colors = CreatureColors(palettes.first);
    expect(
      colors.body.toARGB32(),
      0xFF000000 | int.parse(palettes.first.body.substring(1), radix: 16),
    );
    expect(n(1.25), '1.3');
    expect(n(-2.0), '-2');
  });

  testWidgets('draws every species at every stage in every palette, with its label', (
    tester,
  ) async {
    for (final kind in species) {
      for (final stage in stages) {
        for (final palette in palettes) {
          await tester.pumpWidget(
            Directionality(
              textDirection: TextDirection.ltr,
              child: SizedBox(
                width: 140,
                height: 130,
                child: Creature(species: kind, stage: stage, palette: palette, cracked: true),
              ),
            ),
          );
          expect(
            find.bySemanticsLabel(creatureLabel(kind, stage, palette, cracked: true)),
            findsOneWidget,
          );
        }
      }
    }
    expect(tester.takeException(), isNull);
  });

  test('repaints for another drawing or another movement', () {
    final art = creatureArt(species.first, egg, palettes.first);
    expect(CreaturePainter(art).shouldRepaint(CreaturePainter(art)), isFalse);
    expect(
      CreaturePainter(art)
          .shouldRepaint(CreaturePainter(creatureArt(species.last, egg, palettes.first))),
      isTrue,
    );
    expect(CreaturePainter(art).shouldRepaint(CreaturePainter(art, wobbles: true)), isTrue);
    expect(CreaturePainter(art).shouldRepaint(CreaturePainter(art, reducedMotion: true)), isTrue);
    // Another flight of hearts, even as many as before.
    final controller = AnimationController(vsync: const TestVSync());
    final flight = HeartFlight(controller, const [Offset.zero]);
    final other = HeartFlight(controller, const [Offset.zero]);
    expect(
      CreaturePainter(art, hearts: [flight]).shouldRepaint(CreaturePainter(art, hearts: [other])),
      isTrue,
    );
    expect(
      CreaturePainter(art, hearts: [flight]).shouldRepaint(CreaturePainter(art, hearts: [flight])),
      isFalse,
    );
    controller.dispose();
  });

  group('a touched creature', () {
    late List<MethodCall> haptics;
    late int touches;

    setUp(() {
      haptics = [];
      touches = 0;
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'HapticFeedback.vibrate') haptics.add(call);
          return null;
        },
      );
    });

    Future<void> show(WidgetTester tester, Stage stage, {bool reducedMotion = false}) =>
        tester.pumpWidget(
          MediaQuery(
            data: MediaQueryData(disableAnimations: reducedMotion),
            child: Directionality(
              textDirection: TextDirection.ltr,
              child: Center(
                child: SizedBox(
                  width: 280,
                  height: 260,
                  child: Creature(
                    species: species.first,
                    stage: stage,
                    palette: palettes.first,
                    interactive: true,
                    onTouch: () => touches++,
                  ),
                ),
              ),
            ),
          ),
        );

    CreaturePainter painter(WidgetTester tester) =>
        tester
                .widget<CustomPaint>(
                  find.descendant(of: find.byType(Creature), matching: find.byType(CustomPaint)),
                )
                .painter!
            as CreaturePainter;

    testWidgets('breathes and blinks at rest', (tester) async {
      await show(tester, stages.last);
      expect(painter(tester).rest!.isAnimating, isTrue);
      // Half a breath, then a blink.
      await tester.pump(const Duration(milliseconds: 1200));
      await tester.pump(const Duration(milliseconds: 2600));
      expect(tester.takeException(), isNull);
    });

    testWidgets('jumps with three hearts, a tap of the phone, and tells the screen', (
      tester,
    ) async {
      await show(tester, stages.last);
      await tester.tap(find.byType(Creature));
      // The first frame starts the jump; the second paints it half way.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 350));
      expect(painter(tester).reaction!.value, inExclusiveRange(0, 1));
      expect(painter(tester).wobbles, isFalse);
      expect(painter(tester).hearts.single.starts, hasLength(3));
      expect(haptics, hasLength(1));
      expect(touches, 1);
      // A second touch while it flies adds hearts.
      await tester.tap(find.byType(Creature));
      await tester.pump(const Duration(milliseconds: 100));
      expect(painter(tester).hearts, hasLength(2));
      await tester.pump(const Duration(seconds: 2));
      expect(painter(tester).hearts, isEmpty);
      expect(painter(tester).reaction!.isAnimating, isFalse);
    });

    testWidgets('wobbles as an egg, without hearts', (tester) async {
      await show(tester, egg);
      await tester.tap(find.byType(Creature));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 150));
      expect(painter(tester).wobbles, isTrue);
      expect(painter(tester).reaction!.value, inExclusiveRange(0, 1));
      expect(painter(tester).hearts, isEmpty);
      expect(touches, 1);
    });

    testWidgets('stays still with reduced motion, keeping the tap and the fading hearts', (
      tester,
    ) async {
      await show(tester, stages.last, reducedMotion: true);
      expect(painter(tester).rest!.isAnimating, isFalse);
      await tester.tap(find.byType(Creature));
      await tester.pump(const Duration(milliseconds: 300));
      expect(painter(tester).reaction!.isAnimating, isFalse);
      expect(painter(tester).reducedMotion, isTrue);
      expect(painter(tester).hearts, hasLength(1));
      expect(haptics, hasLength(1));
      await tester.pump(const Duration(seconds: 2));
      expect(painter(tester).hearts, isEmpty);
    });

    testWidgets('can be touched with VoiceOver, as a button read with its label', (tester) async {
      final semantics = tester.ensureSemantics();
      await show(tester, stages.last);
      final label = creatureLabel(species.first, stages.last, palettes.first);
      expect(
        tester.getSemantics(find.bySemanticsLabel(label)),
        matchesSemantics(label: label, isButton: true, hasTapAction: true),
      );
      tester.semantics.tap(find.semantics.byLabel(label));
      await tester.pump(const Duration(milliseconds: 100));
      expect(touches, 1);
      semantics.dispose();
    });

    testWidgets('starts moving again when motion comes back', (tester) async {
      await show(tester, stages.last, reducedMotion: true);
      await show(tester, stages.last);
      expect(painter(tester).rest!.isAnimating, isTrue);
    });
  });
}
