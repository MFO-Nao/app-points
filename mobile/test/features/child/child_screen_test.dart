import 'dart:async';

import 'package:eclo/components/creature/creature.dart';
import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/points_repository.dart';
import 'package:eclo/domain/points_text.dart';
import 'package:eclo/features/care/meals_store.dart';
import 'package:eclo/features/care/sleeps_store.dart';
import 'package:eclo/features/child/child_screen.dart';
import 'package:eclo/features/children/children_store.dart';
import 'package:eclo/features/missions/missions_store.dart';
import 'package:eclo/features/routines/routines_store.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_care.dart';
import '../../support/fake_children.dart';
import '../../support/fake_missions.dart';
import '../../support/fake_points.dart';
import '../../support/fake_routines.dart';

final child = Child(id: 'child-1', firstName: 'Léa', species: species[1], palette: palettes[2]);
final baby = stages[1];

FakeAuthRepository signedIn() => FakeAuthRepository(initial: const SignedIn('parent@example.com'));

/// The app on Léa's screen, with [total] points.
Future<({FakeChildrenRepository children, FakePointsRepository points})> openLea(
  WidgetTester tester, {
  int total = 0,
}) async {
  final children = FakeChildrenRepository(children: [child], totals: {child.id: total});
  final points = FakePointsRepository(children);
  await openApp(tester, auth: signedIn(), children: children, points: points);
  await tester.tap(find.text(child.firstName));
  await tester.pumpAndSettle();
  return (children: children, points: points);
}

Future<void> openSheet(WidgetTester tester) async {
  await tester.tap(button('Donner des points'));
  await tester.pumpAndSettle();
}

Future<void> give(WidgetTester tester, String reason) async {
  await tester.enterText(find.byType(TextField), reason);
  await tester.tap(button('Donner'));
  await tester.pumpAndSettle();
}

String total(WidgetTester tester) => tester.widget<Text>(find.byKey(const Key('total'))).data!;

/// The creature of the screen (a celebration shows its own above it).
Creature creature(WidgetTester tester) => tester.widget<Creature>(find.byType(Creature).first);

IconButton step(WidgetTester tester, String tooltip) => tester.widget<IconButton>(
  find.ancestor(of: find.byTooltip(tooltip), matching: find.byType(IconButton)),
);

void main() {
  testWidgets('a child opens on their total, creature, progress and the actions', (tester) async {
    await openLea(tester, total: 3);
    expect(find.text('Léa'), findsOneWidget);
    expect(total(tester), shortPointsText(3));
    expect(find.text(stages.first.label), findsOneWidget);
    expect(
      find.text('Encore ${pointsText(baby.threshold - 3)} avant ${baby.label}'),
      findsOneWidget,
    );
    expect(creature(tester).stage, stages.first);
    expect(creature(tester).interactive, isTrue);
    expect(find.text('Maintenant'), findsOneWidget);
    expect(find.text('Rien en attente. Bravo Léa !'), findsOneWidget);
    expect(button('Donner des points'), findsOneWidget);
    expect(find.bySemanticsLabel('Préparer : mission, routines, garde-robe'), findsOneWidget);
  });

  testWidgets('the last stage leads to its last gifts, then says they are all earned', (
    tester,
  ) async {
    final last = accessories.map((a) => a.threshold).reduce((a, b) => a > b ? a : b);
    final children = FakeChildrenRepository(children: [child], totals: {child.id: last - 1});
    await openApp(tester, auth: signedIn(), children: children);
    await tester.tap(find.text(child.firstName));
    await tester.pumpAndSettle();
    expect(find.text(stages.last.label), findsOneWidget);
    expect(find.text('Encore 1 point avant un cadeau'), findsOneWidget);

    children.otherPhone(totals: {child.id: last});
    await tester.pumpAndSettle();
    await tester.tap(button('Continuer'));
    await tester.pumpAndSettle();
    expect(find.text('Tous les cadeaux sont gagnés !'), findsOneWidget);
  });

  testWidgets('gives points with a reason: the total rises and the creature reacts', (
    tester,
  ) async {
    final (children: _, :points) = await openLea(tester, total: 2);
    await openSheet(tester);
    expect(find.text(pointsText(defaultPointsPerGift)), findsOneWidget);
    await tester.tap(find.byTooltip('Un point de plus'));
    await tester.pump();
    await give(tester, '  a mis   la table ');
    expect(points.gifts.single.$1, child.id);
    expect(points.gifts.single.$2.points, defaultPointsPerGift + 1);
    expect(points.gifts.single.$2.reason, 'a mis la table');
    expect(find.text('Motif'), findsNothing);
    expect(total(tester), shortPointsText(2 + defaultPointsPerGift + 1));
    expect(creature(tester).reactions, 1);
  });

  testWidgets('the phone vibrates lightly once the points are saved, not when they fail', (
    tester,
  ) async {
    final haptics = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
      call,
    ) async {
      if (call.method == 'HapticFeedback.vibrate') haptics.add(call.arguments);
      return null;
    });
    final (:children, :points) = await openLea(tester);
    await openSheet(tester);
    points.nextGive = DataFailure.network;
    await give(tester, 'a mis la table');
    expect(haptics, isEmpty);
    await tester.tap(button('Donner'));
    await tester.pumpAndSettle();
    expect(haptics, ['HapticFeedbackType.lightImpact']);
    // Given on the other phone: this one stays quiet.
    children.otherPhone(totals: {child.id: defaultPointsPerGift + 1});
    await tester.pumpAndSettle();
    expect(total(tester), shortPointsText(defaultPointsPerGift + 1));
    expect(haptics, hasLength(1));
  });

  testWidgets('the points go from 1 to the maximum', (tester) async {
    await openLea(tester);
    await openSheet(tester);
    final slider = find.byType(Slider);
    await tester.drag(slider, const Offset(-1000, 0));
    await tester.pump();
    expect(find.text(pointsText(1)), findsOneWidget);
    expect(step(tester, 'Un point de moins').onPressed, isNull);
    await tester.drag(slider, const Offset(1000, 0));
    await tester.pump();
    expect(find.text(pointsText(maxPointsPerGift)), findsOneWidget);
    expect(step(tester, 'Un point de plus').onPressed, isNull);
    await tester.tap(find.byTooltip('Un point de moins'));
    await tester.pump();
    expect(find.text(pointsText(maxPointsPerGift - 1)), findsOneWidget);
  });

  testWidgets('asks for a reason before sending anything', (tester) async {
    final (children: _, :points) = await openLea(tester);
    await openSheet(tester);
    const missing = 'Écris le motif, en 60 caractères au plus.';
    expect(find.text(missing), findsNothing);
    await give(tester, '   ');
    expect(find.text(missing), findsOneWidget);
    expect(points.gifts, isEmpty);
    // The message follows what is typed.
    await tester.enterText(find.byType(TextField), 'a rangé');
    await tester.pump();
    expect(find.text(missing), findsNothing);
  });

  testWidgets('a failure keeps the sheet, the points and the reason, to try again', (tester) async {
    final (children: _, :points) = await openLea(tester, total: 4);
    await openSheet(tester);
    points.nextGive = DataFailure.network;
    await give(tester, 'a rangé');
    expect(
      find.text('Pas de connexion : les points ne sont pas enregistrés. Réessaie.'),
      findsOneWidget,
    );
    expect(find.text('a rangé'), findsOneWidget);
    expect(total(tester), shortPointsText(4));
    points.nextGive = DataFailure.unknown;
    await tester.tap(button('Donner'));
    await tester.pumpAndSettle();
    expect(
      find.text('Un problème est survenu : les points ne sont pas enregistrés. Réessaie.'),
      findsOneWidget,
    );
    await tester.tap(button('Donner'));
    await tester.pumpAndSettle();
    expect(points.gifts, hasLength(1));
    expect(total(tester), shortPointsText(4 + defaultPointsPerGift));
  });

  testWidgets('while the points are sent, nothing else gives them or closes the sheet', (
    tester,
  ) async {
    final (children: _, :points) = await openLea(tester);
    await openSheet(tester);
    points.hold = Completer();
    await tester.enterText(find.byType(TextField), 'a aidé');
    await tester.tap(button('Donner'));
    await tester.pump();
    expect(find.text('Envoi…'), findsOneWidget);
    await tester.tap(button('Envoi…'), warnIfMissed: false);
    await tester.binding.handlePopRoute();
    await tester.pump();
    expect(find.text('Envoi…'), findsOneWidget);
    points.hold!.complete();
    await tester.pumpAndSettle();
    expect(points.gifts, hasLength(1));
    expect(find.text('Motif'), findsNothing);
  });

  testWidgets('the sheet closes without giving anything', (tester) async {
    final (children: _, :points) = await openLea(tester);
    await openSheet(tester);
    await tester.tap(find.byTooltip('Fermer'));
    await tester.pumpAndSettle();
    expect(find.text('Motif'), findsNothing);
    expect(points.gifts, isEmpty);
    expect(creature(tester).reactions, 0);
  });

  testWidgets('the egg hatches: the species is told, then the baby shows', (tester) async {
    await openLea(tester, total: baby.threshold - 1);
    expect(creature(tester).cracked, isTrue);
    await openSheet(tester);
    await give(tester, 'a été courageuse');
    expect(find.text('Ton œuf a éclos !'), findsOneWidget);
    expect(find.text(child.species.reveal), findsOneWidget);
    expect(find.byKey(const Key('celebration-stage')), findsOneWidget);
    // Behind the celebration, the screen keeps the egg until the hatching is closed.
    expect(creature(tester).stage, stages.first);
    await tester.tap(button('Continuer'));
    await tester.pumpAndSettle();
    expect(find.text('Ton œuf a éclos !'), findsNothing);
    expect(creature(tester).stage, baby);
    expect(find.text(baby.label), findsOneWidget);
  });

  testWidgets('an egg that skips a stage hatches first, then grows', (tester) async {
    final small = stages[2];
    final (:children, points: _) = await openLea(tester, total: baby.threshold - 1);
    children.otherPhone(totals: {child.id: small.threshold});
    await tester.pumpAndSettle();
    expect(find.text('Ton œuf a éclos !'), findsOneWidget);
    // Any tap closes it.
    await tester.tapAt(const Offset(20, 300));
    await tester.pumpAndSettle();
    expect(find.text('Ta créature a grandi !'), findsOneWidget);
    expect(find.byKey(const Key('celebration-species')), findsNothing);
    await tester.tap(button('Continuer'));
    await tester.pumpAndSettle();
    expect(find.text('Ta créature a grandi !'), findsNothing);
    expect(creature(tester).stage, small);
  });

  testWidgets('points given on the other phone show and make the creature react', (tester) async {
    final (:children, points: _) = await openLea(tester, total: baby.threshold);
    children.otherPhone(totals: {child.id: baby.threshold + 5});
    await tester.pumpAndSettle();
    expect(total(tester), shortPointsText(baby.threshold + 5));
    expect(creature(tester).reactions, 1);
    expect(find.text('Ta créature a grandi !'), findsNothing);
  });

  testWidgets('« ＋ » tells what each line holds', (tester) async {
    await openLea(tester);
    await tester.tap(find.bySemanticsLabel('Préparer : mission, routines, garde-robe'));
    await tester.pumpAndSettle();
    expect(find.text('Préparer'), findsOneWidget);
    expect(find.text('Aucune en cours'), findsOneWidget);
    expect(find.text("Aucune aujourd'hui"), findsOneWidget);
    expect(find.text('Les accessoires arrivent avec les points'), findsOneWidget);
    // A line that waits does nothing.
    await tester.tap(find.text('Garde-robe'));
    await tester.pumpAndSettle();
    expect(find.text('Préparer'), findsOneWidget);
    await tester.tap(find.byTooltip('Fermer'));
    await tester.pumpAndSettle();
    expect(find.text('Préparer'), findsNothing);
  });

  group('before the child is read', () {
    Future<FakeChildrenRepository> openScreen(
      WidgetTester tester,
      FakeChildrenRepository children,
    ) async {
      final store = ChildrenStore(children, 'family-1')..start();
      addTearDown(store.dispose);
      final missions = MissionsStore(
        FakeMissionsRepository(children, clock: DateTime.now),
        'family-1',
      )..start();
      addTearDown(missions.dispose);
      final meals = MealsStore(FakeMealsRepository(children, clock: DateTime.now), 'family-1')
        ..start();
      addTearDown(meals.dispose);
      final sleeps = SleepsStore(FakeSleepsRepository(), 'family-1')..start();
      addTearDown(sleeps.dispose);
      final routines = RoutinesStore(FakeRoutinesRepository(children), 'family-1')..start();
      addTearDown(routines.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [pointsRepositoryProvider.overrideWithValue(FakePointsRepository(children))],
          child: MaterialApp(
            home: Builder(
              builder: (context) => TextButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => ChildScreen(
                      store: store,
                      missions: missions,
                      meals: meals,
                      sleeps: sleeps,
                      routines: routines,
                      childId: child.id,
                    ),
                  ),
                ),
                child: const Text('Ouvrir'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Ouvrir'));
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      return children;
    }

    testWidgets('waits for the children, then shows the child', (tester) async {
      final children = FakeChildrenRepository(children: [child])..readHold = Completer();
      await openScreen(tester, children);
      expect(find.bySemanticsLabel('Chargement'), findsOneWidget);
      children.readHold!.complete();
      await tester.pump();
      expect(find.text('Léa'), findsOneWidget);
    });

    testWidgets('explains a failed read and tries again', (tester) async {
      final children = FakeChildrenRepository(children: [child])..nextRead = DataFailure.network;
      await openScreen(tester, children);
      expect(find.text('Pas de connexion. Vérifie le réseau et réessaie.'), findsOneWidget);
      await tester.tap(button('Réessayer'));
      await tester.pump();
      expect(find.text('Léa'), findsOneWidget);
    });

    testWidgets('a child not in the family leads back to the children', (tester) async {
      await openScreen(tester, FakeChildrenRepository());
      expect(find.text("Cet enfant n'est pas dans ta famille."), findsOneWidget);
      await tester.tap(button('Retour aux enfants'));
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('Ouvrir'), findsOneWidget);
    });
  });
}
