import 'dart:async';

import 'package:eclo/components/creature/creature.dart';
import 'package:eclo/components/ui/gift_gauge_bar.dart';
import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/domain/gift_gauge.dart';
import 'package:eclo/domain/points_text.dart';
import 'package:eclo/features/sound/sounds.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_children.dart';
import '../../support/fake_points.dart';
import '../../support/fake_seen.dart';

final child = Child(id: 'child-1', firstName: 'Léa', species: species[1], palette: palettes[2]);

/// The accessories of the game by increasing threshold: the first ones a child earns.
final byThreshold = [...accessories]..sort((a, b) => a.threshold.compareTo(b.threshold));
final first = byThreshold[0];
final second = byThreshold[1];

/// The app on Léa's screen with [total] points, wearing [wearing].
Future<FakeChildrenRepository> openLea(
  WidgetTester tester, {
  required int total,
  List<String> wearing = const [],
  MemoryStorage? seen,
}) async {
  final children = FakeChildrenRepository(
    children: [child.dressed(wearing)],
    totals: {child.id: total},
  );
  await openApp(
    tester,
    auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
    children: children,
    points: FakePointsRepository(children),
    seen: seen,
  );
  await tester.tap(find.text(child.firstName));
  await tester.pumpAndSettle();
  return children;
}

Creature creature(WidgetTester tester) => tester.widget<Creature>(find.byType(Creature).first);

Future<void> openPrepare(WidgetTester tester) async {
  await tester.tap(find.bySemanticsLabel(RegExp('^Préparer')));
  await tester.pumpAndSettle();
}

Future<void> openWardrobe(WidgetTester tester) async {
  await openPrepare(tester);
  await tester.tap(find.text('Garde-robe'));
  await tester.pumpAndSettle();
}

Finder tile(Accessory accessory) => find.byKey(ValueKey('accessory-${accessory.id}'));

void main() {
  testWidgets('a new accessory shows a dot on « ＋ », gone once the wardrobe is open', (
    tester,
  ) async {
    final seen = MemoryStorage();
    await openLea(tester, total: first.threshold, seen: seen);
    expect(find.byKey(const Key('new-dot')), findsOneWidget);
    expect(
      find.bySemanticsLabel('Préparer : mission, routines, garde-robe, du nouveau'),
      findsOneWidget,
    );

    await openPrepare(tester);
    expect(find.text('1 accessoire, nouveau'), findsOneWidget);
    await tester.tap(find.text('Garde-robe'));
    await tester.pumpAndSettle();
    expect(find.text('Garde-robe'), findsOneWidget);
    await tester.tap(find.byTooltip('Fermer'));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('new-dot')), findsNothing);
    // Kept on the phone for the next time.
    expect(seen.value, '{"${child.id}":1}');
  });

  testWidgets('no dot for what this phone has already seen', (tester) async {
    await openLea(tester, total: first.threshold, seen: MemoryStorage('{"${child.id}":1}'));
    expect(find.byKey(const Key('new-dot')), findsNothing);
    await openPrepare(tester);
    expect(find.text('1 accessoire'), findsOneWidget);
  });

  testWidgets('a tap puts an accessory on, everywhere, and another takes it off', (tester) async {
    final children = await openLea(tester, total: first.threshold);
    await openWardrobe(tester);
    // Only what is unlocked shows, on the slot of the last one.
    expect(tile(first), findsOneWidget);
    expect(tile(second), findsNothing);

    await tester.tap(tile(first));
    await tester.pumpAndSettle();
    expect(children.outfits.single.$1, child.id);
    expect(children.outfits.single.$2, [first.id]);
    expect(creature(tester).accessories, [first.id]);
    expect(find.bySemanticsLabel(RegExp('avec ${first.label.toLowerCase()}\$')), findsOneWidget);

    await tester.tap(tile(first));
    await tester.pumpAndSettle();
    expect(children.outfits.last.$2, isEmpty);
    expect(creature(tester).accessories, isEmpty);

    // Worn on the home screen too.
    await tester.tap(tile(first));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Fermer'));
    await tester.pumpAndSettle();
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(creature(tester).accessories, [first.id]);
  });

  testWidgets('a failure puts the previous outfit back, and says so', (tester) async {
    final children = await openLea(tester, total: first.threshold);
    await openWardrobe(tester);
    children.dressHold = Completer<void>();
    children.nextDress = DataFailure.network;
    await tester.tap(tile(first));
    await tester.pump();
    // Shown at once, before it is saved.
    expect(creature(tester).accessories, [first.id]);
    children.dressHold!.complete();
    await tester.pumpAndSettle();
    expect(creature(tester).accessories, isEmpty);
    expect(
      find.text("Pas de connexion : la tenue n'est pas enregistrée. Réessaie."),
      findsOneWidget,
    );
  });

  testWidgets('one accessory per slot, and each slot opens its own', (tester) async {
    final all = accessories.map((a) => a.threshold).reduce((a, b) => a > b ? a : b);
    final head = accessories.where((a) => a.slot == 'head').toList();
    final eyes = accessories.where((a) => a.slot == 'eyes').toList();
    final children = await openLea(tester, total: all);
    await openWardrobe(tester);

    await tester.tap(tile(head[0]));
    await tester.pumpAndSettle();
    await tester.tap(tile(head[1]));
    await tester.pumpAndSettle();
    expect(children.outfits.last.$2, [head[1].id]);

    await tester.tap(find.text(slots.firstWhere((s) => s.id == 'eyes').label));
    await tester.pumpAndSettle();
    expect(tile(head[0]), findsNothing);
    await tester.tap(tile(eyes[0]));
    await tester.pumpAndSettle();
    expect(children.outfits.last.$2, [head[1].id, eyes[0].id]);
  });

  testWidgets('an outfit chosen on the other phone shows here', (tester) async {
    final children = await openLea(tester, total: first.threshold);
    children.children[0] = children.children[0].dressed([first.id]);
    children.otherPhone();
    await tester.pumpAndSettle();
    expect(creature(tester).accessories, [first.id]);
  });

  testWidgets('a new accessory is celebrated, after the stage', (tester) async {
    final children = await openLea(tester, total: first.threshold - 1);
    children.otherPhone(totals: {child.id: second.threshold});
    await tester.pumpAndSettle();
    for (final accessory in [first, second]) {
      expect(find.text('Nouvel accessoire !'), findsOneWidget);
      expect(find.text(accessory.label), findsOneWidget);
      await tester.tap(button('Continuer'));
      await tester.pumpAndSettle();
    }
    expect(find.text('Nouvel accessoire !'), findsNothing);
  });

  testWidgets('a stage and an accessory reached together: the stage first, then the accessory', (
    tester,
  ) async {
    final stage = stages[2];
    final accessory = byThreshold.firstWhere((a) => a.threshold >= stage.threshold);
    final children = await openLea(tester, total: stage.threshold - 1);
    children.otherPhone(totals: {child.id: accessory.threshold});
    await tester.pumpAndSettle();
    expect(find.text('Ta créature a grandi !'), findsOneWidget);
    expect(find.text('Nouvel accessoire !'), findsNothing);
    expect(playedSounds.played, [Sound.evolution]);
    await tester.tap(button('Continuer'));
    await tester.pumpAndSettle();
    expect(find.text('Nouvel accessoire !'), findsOneWidget);
    expect(playedSounds.played, [Sound.evolution, Sound.accessory]);
    expect(find.text(accessory.label), findsOneWidget);
  });

  testWidgets('the gifts of the stage lie on the gauge, the next one told first', (tester) async {
    final baby = stages[1];
    await openLea(tester, total: baby.threshold);
    final gauge = giftGauge(baby.threshold);
    expect(gauge.gifts, isNotEmpty);
    expect(find.byType(ParcelIcon), findsNWidgets(gauge.gifts.length));
    expect(find.text('Encore ${pointsText(gauge.pointsToGift!)} avant un cadeau'), findsOneWidget);
    expect(
      find.text(
        'Encore ${pointsText(stages[2].threshold - baby.threshold)} avant ${stages[2].label}',
      ),
      findsOneWidget,
    );
    // The card of the home screen shows them too.
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byType(ParcelIcon), findsNWidgets(gauge.gifts.length));
  });
}
