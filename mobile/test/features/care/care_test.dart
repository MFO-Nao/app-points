import 'dart:math' as math;

import 'package:eclo/components/creature/creature.dart';
import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/meals_repository.dart';
import 'package:eclo/data/sleeps_repository.dart';
import 'package:eclo/domain/accessories.dart';
import 'package:eclo/domain/points_text.dart';
import 'package:eclo/domain/progress.dart';
import 'package:eclo/features/care/care_messages.dart';
import 'package:eclo/features/care/child_care.dart' show mealHold, poopHold;
import 'package:eclo/features/celebration/evolution_celebration.dart';
import 'package:eclo/features/missions/launch_mission_sheet.dart';
import 'package:eclo/features/wardrobe/wardrobe_sheet.dart';
import 'package:eclo/features/sound/sounds.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_care.dart';
import '../../support/fake_children.dart';

final child = Child(id: 'child-1', firstName: 'Léa', species: species[0], palette: palettes[1]);

/// The time the fake clock shows; tests move it on.
var time = DateTime(2026, 12, 16, 10);

/// A total past the hatching, with no stage nor accessory to celebrate in the next few points.
int hatchedTotal() {
  for (var total = stages[1].threshold; ; total++) {
    if (stagesToCelebrate(total, total + 3).isEmpty &&
        accessoriesCrossed(total, total + 3).isEmpty) {
      return total;
    }
  }
}

typedef Family = ({
  FakeChildrenRepository children,
  FakeMealsRepository meals,
  FakeSleepsRepository sleeps,
});

/// The app with Léa at [total] points, her meals and sleeps set by [prepare]; on her screen unless
/// [home].
Future<Family> openLea(
  WidgetTester tester, {
  int? total,
  void Function(Family family)? prepare,
  bool home = false,
}) async {
  time = DateTime(2026, 12, 16, 10);
  final children = FakeChildrenRepository(
    children: [child],
    totals: {child.id: total ?? hatchedTotal()},
  );
  final family = (
    children: children,
    meals: FakeMealsRepository(children, clock: () => time),
    sleeps: FakeSleepsRepository(),
  );
  prepare?.call(family);
  await openApp(
    tester,
    auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
    children: children,
    meals: family.meals,
    sleeps: family.sleeps,
    clock: () => time,
  );
  if (!home) {
    await tester.tap(find.text(child.firstName));
    await tester.pumpAndSettle();
  }
  return family;
}

/// Moves the clock on by [by], as the phone would.
Future<void> wait(WidgetTester tester, Duration by) async {
  time = time.add(by);
  await tester.pump(by);
  await tester.pumpAndSettle();
}

String shownTotal(WidgetTester tester) => tester.widget<Text>(find.byKey(const Key('total'))).data!;

Finder button(String label) => find.bySemanticsLabel(label);

/// What VoiceOver was last told by the care.
Finder said(String text) => find.bySemanticsLabel(text);

Future<void> tapCare(WidgetTester tester, String label) async {
  await tester.tap(button(label));
  await tester.pump();
}

void main() {
  testWidgets('feeds the creature: it eats, earns a point once eaten, then is full', (
    tester,
  ) async {
    final total = hatchedTotal();
    final (:children, :meals, sleeps: _) = await openLea(tester, total: total);
    expect(button('Nourrir'), findsOneWidget);
    expect(button('Dormir'), findsOneWidget);
    await tapCare(tester, 'Nourrir');
    expect(meals.feeds, 1);
    expect(said(ateText('Léa', carePoints)), findsOneWidget);
    expect(find.text('+$carePoints'), findsOneWidget);
    // The total waits for the meal to be eaten.
    expect(shownTotal(tester), shortPointsText(total));
    await tester.pump(mealHold);
    await tester.pumpAndSettle();
    expect(shownTotal(tester), shortPointsText(total + carePoints));
    expect(children.totals[child.id], total + carePoints);
    // Full: « Nourrir » waits, greyed, and says why.
    expect(button('Nourrir, indisponible : ventre plein'), findsOneWidget);
    expect(find.byKey(const Key('full')), findsOneWidget);
    await tester.tap(button('Nourrir, indisponible : ventre plein'));
    await tester.pump();
    expect(meals.feeds, 1);
    // Hungry again once digested, without anything else changing.
    await wait(tester, const Duration(minutes: mealFullMinutes));
    expect(button('Nourrir'), findsOneWidget);
    expect(find.byKey(const Key('full')), findsNothing);
  });

  testWidgets('the creature and its cares play their sounds, and none once they are off', (
    tester,
  ) async {
    await openLea(
      tester,
      prepare: (family) =>
          family.meals.ate(child.id, ago: const Duration(minutes: poopDelayMinutes)),
    );
    await tester.tap(find.byType(Creature).first);
    await tester.pumpAndSettle();
    expect(playedSounds.played, [Sound.tap]);
    await tapCare(tester, 'Nettoyer le caca');
    await tester.pumpAndSettle();
    expect(playedSounds.played.last, Sound.bubbles);
    await tapCare(tester, 'Nourrir');
    await tester.pumpAndSettle();
    expect(playedSounds.played.last, Sound.crunch);
    await wait(tester, const Duration(minutes: mealFullMinutes));
    await tapCare(tester, 'Dormir');
    await tester.pumpAndSettle();
    expect(playedSounds.played.last, Sound.night);
    await tapCare(tester, 'Réveiller');
    await tester.pumpAndSettle();
    expect(playedSounds.played, [
      Sound.tap,
      Sound.bubbles,
      Sound.crunch,
      Sound.night,
      Sound.morning,
    ]);

    // Off in the settings: the cares go on in silence.
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    await openSettings(tester);
    await tester.tap(find.byKey(const Key('sounds')));
    await tester.pumpAndSettle();
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    await tester.tap(find.text(child.firstName));
    await tester.pumpAndSettle();
    await tapCare(tester, 'Dormir');
    await tester.pumpAndSettle();
    await tester.tap(find.byType(Creature).first);
    await tester.pumpAndSettle();
    expect(playedSounds.played, hasLength(5));
  });

  testWidgets('a poop shows a while after a meal; cleaned, it spins away and earns a point', (
    tester,
  ) async {
    final total = hatchedTotal();
    final (:children, :meals, sleeps: _) = await openLea(
      tester,
      total: total,
      prepare: (family) =>
          family.meals.ate(child.id, ago: const Duration(minutes: poopDelayMinutes - 1)),
    );
    expect(button('Nettoyer le caca'), findsNothing);
    await wait(tester, const Duration(minutes: 1));
    expect(button('Nettoyer le caca'), findsOneWidget);
    await tapCare(tester, 'Nettoyer le caca');
    expect(meals.cleanings, 1);
    expect(said(cleanedText('Léa', carePoints)), findsOneWidget);
    expect(button('Nettoyer le caca'), findsNothing);
    expect(shownTotal(tester), shortPointsText(total));
    await tester.pump(poopHold);
    await tester.pumpAndSettle();
    expect(shownTotal(tester), shortPointsText(total + carePoints));
    expect(children.totals[child.id], total + carePoints);
  });

  testWidgets('shows at most the last poops, each in its own place', (tester) async {
    await openLea(
      tester,
      prepare: (family) {
        for (var i = 0; i <= maxVisiblePoops; i++) {
          family.meals.ate(
            child.id,
            ago: Duration(minutes: poopDelayMinutes + (maxVisiblePoops - i) * mealFullMinutes),
          );
        }
      },
    );
    expect(button('Nettoyer le caca'), findsNWidgets(maxVisiblePoops));
    final places = {
      for (final poop in tester.widgetList(find.bySemanticsLabel('Nettoyer le caca')))
        tester.getTopLeft(find.byWidget(poop)),
    };
    expect(places, hasLength(maxVisiblePoops));
  });

  testWidgets('a poop not cleaned comes back, and says why', (tester) async {
    final (:children, :meals, sleeps: _) = await openLea(
      tester,
      prepare: (family) => family.meals
        ..ate(child.id, ago: const Duration(minutes: poopDelayMinutes))
        ..nextClean = CleanFailure.network,
    );
    final before = children.totals[child.id];
    await tapCare(tester, 'Nettoyer le caca');
    await tester.pumpAndSettle();
    expect(find.text(cleanMessages[CleanFailure.network]!), findsOneWidget);
    expect(button('Nettoyer le caca'), findsOneWidget);
    expect(children.totals[child.id], before);
  });

  testWidgets('a meal not given says why, and lets the child try again', (tester) async {
    final (children: _, :meals, sleeps: _) = await openLea(
      tester,
      prepare: (family) => family.meals.nextFeed = FeedFailure.network,
    );
    await tapCare(tester, 'Nourrir');
    await tester.pumpAndSettle();
    expect(find.text(feedMessages[FeedFailure.network]!), findsOneWidget);
    await tapCare(tester, 'Nourrir');
    await tester.pumpAndSettle();
    expect(meals.feeds, 2);
    expect(find.text(feedMessages[FeedFailure.network]!), findsNothing);
    expect(button('Nourrir, indisponible : ventre plein'), findsOneWidget);
  });

  testWidgets('fed first on the other phone: full, without an error', (tester) async {
    final (children: _, :meals, sleeps: _) = await openLea(tester);
    meals.ate(child.id);
    await tapCare(tester, 'Nourrir');
    await tester.pumpAndSettle();
    expect(find.text(feedMessages[FeedFailure.full]!), findsOneWidget);
    expect(find.text(feedMessages[FeedFailure.network]!), findsNothing);
    expect(button('Nourrir, indisponible : ventre plein'), findsOneWidget);
  });

  testWidgets('meals not read: « Nourrir » waits, and the scene offers to read them again', (
    tester,
  ) async {
    final (children: _, :meals, sleeps: _) = await openLea(
      tester,
      prepare: (family) => family.meals.nextRead = DataFailure.network,
    );
    expect(find.text("Les repas n'ont pas pu être lus."), findsOneWidget);
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.text("Les repas n'ont pas pu être lus."), findsNothing);
    expect(meals.reads, 2);
    expect(button('Nourrir'), findsOneWidget);
  });

  testWidgets('puts the creature to bed: the screen turns to night, then wakes it up', (
    tester,
  ) async {
    final (children: _, meals: _, :sleeps) = await openLea(tester);
    await tapCare(tester, 'Dormir');
    await tester.pumpAndSettle();
    expect(sleeps.sleeps[child.id], isTrue);
    expect(said(sleepText('Léa', asleep: true)), findsOneWidget);
    expect(button('Réveiller'), findsOneWidget);
    expect(button('Nourrir'), findsNothing);
    expect(find.bySemanticsLabel(RegExp('^Léa dort\\. Créature')), findsOneWidget);
    final night = Theme.of(tester.element(find.byKey(const Key('total'))));
    expect(night.colorScheme.brightness, Brightness.dark);
    // A touch does not wake it.
    await tester.tap(find.bySemanticsLabel(RegExp('^Léa dort')));
    await tester.pumpAndSettle();
    expect(button('Réveiller'), findsOneWidget);
    await tapCare(tester, 'Réveiller');
    await tester.pumpAndSettle();
    expect(sleeps.sleeps[child.id], isFalse);
    expect(said(sleepText('Léa', asleep: false)), findsOneWidget);
    expect(button('Nourrir'), findsOneWidget);
    final day = Theme.of(tester.element(find.byKey(const Key('total'))));
    expect(day.colorScheme.brightness, Brightness.light);
  });

  testWidgets('a bedtime not saved goes back to day, and says why', (tester) async {
    await openLea(tester, prepare: (family) => family.sleeps.nextSet = SleepFailure.network);
    await tapCare(tester, 'Dormir');
    await tester.pumpAndSettle();
    expect(find.text(sleepMessage(network: true, bed: true)), findsOneWidget);
    expect(button('Dormir'), findsOneWidget);
  });

  testWidgets('follows a bedtime from the other phone', (tester) async {
    final (children: _, meals: _, :sleeps) = await openLea(tester);
    sleeps.sleeps[child.id] = true;
    sleeps.otherPhone();
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(button('Réveiller'), findsOneWidget);
  });

  testWidgets('points given while asleep wake the creature for a celebration', (tester) async {
    final next = stages[2].threshold;
    final (:children, meals: _, :sleeps) = await openLea(
      tester,
      total: next - 1,
      prepare: (family) => family.sleeps.sleeps[child.id] = true,
    );
    expect(button('Réveiller'), findsOneWidget);
    children.totals[child.id] = next;
    children.otherPhone();
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(sleeps.sleeps[child.id], isFalse);
  });

  testWidgets('a care that reaches a stage is celebrated once its animation is over', (
    tester,
  ) async {
    await openLea(tester, total: stages[2].threshold - carePoints);
    await tapCare(tester, 'Nourrir');
    await tester.pump(mealHold ~/ 2);
    expect(find.byType(EvolutionCelebration), findsNothing);
    await tester.pump(mealHold);
    await tester.pump();
    expect(find.byType(EvolutionCelebration), findsOneWidget);
  });

  testWidgets('at night, the sheets of « ＋ » keep their day colours, readable', (tester) async {
    await openLea(tester, prepare: (family) => family.sleeps.sleeps[child.id] = true);
    await tester.tap(find.bySemanticsLabel(RegExp('^Préparer')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lancer une mission'));
    await tester.pumpAndSettle();
    final sheet = Theme.of(tester.element(find.byType(LaunchMissionSheet)));
    expect(sheet.colorScheme.brightness, Brightness.light);
  });

  testWidgets('at night, the wardrobe keeps its day colours, readable', (tester) async {
    // Enough points for an accessory, so the wardrobe opens.
    final first = accessories.map((accessory) => accessory.threshold).reduce(math.min);
    await openLea(
      tester,
      total: math.max(first, stages[1].threshold),
      prepare: (family) => family.sleeps.sleeps[child.id] = true,
    );
    expect(button('Réveiller'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel(RegExp('^Préparer')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Garde-robe'));
    await tester.pumpAndSettle();
    final sheet = Theme.of(tester.element(find.byType(WardrobeSheet)));
    expect(sheet.colorScheme.brightness, Brightness.light);
  });

  testWidgets('an egg has no care', (tester) async {
    await openLea(
      tester,
      total: 0,
      prepare: (family) =>
          family.meals.ate(child.id, ago: const Duration(minutes: poopDelayMinutes)),
    );
    expect(button('Nourrir'), findsNothing);
    expect(button('Dormir'), findsNothing);
    expect(button('Nettoyer le caca'), findsNothing);
  });

  testWidgets('the home card shows a poop waiting and a creature asleep', (tester) async {
    await openLea(
      tester,
      home: true,
      prepare: (family) {
        family.meals.ate(child.id, ago: const Duration(minutes: poopDelayMinutes));
        family.sleeps.sleeps[child.id] = true;
      },
    );
    expect(find.byKey(const Key('poop-waiting')), findsOneWidget);
    expect(find.byKey(const Key('asleep')), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('Un caca à nettoyer\\. Dort\$')), findsOneWidget);
  });

  testWidgets('the creature eats, sleeps and wakes in its drawing', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Creature(
          species: species[2],
          stage: stages[3],
          palette: palettes[0],
          asleep: 'Léa',
          interactive: true,
        ),
      ),
    );
    expect(find.bySemanticsLabel(RegExp('^Léa dort\\.')), findsOneWidget);
    await tester.pumpWidget(
      MaterialApp(
        home: Creature(
          species: species[2],
          stage: stages[3],
          palette: palettes[0],
          interactive: true,
          meals: 1,
        ),
      ),
    );
    await tester.pump(const Duration(seconds: 4));
    expect(find.bySemanticsLabel(RegExp('^Léa dort')), findsNothing);
  });
}
