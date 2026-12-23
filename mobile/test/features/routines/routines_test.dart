import 'package:eclo/components/creature/creature.dart';
import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/routines_repository.dart';
import 'package:eclo/domain/accessories.dart';
import 'package:eclo/domain/points_text.dart';
import 'package:eclo/domain/progress.dart';
import 'package:eclo/domain/routine.dart';
import 'package:eclo/features/celebration/evolution_celebration.dart';
import 'package:eclo/features/routines/child_routines.dart' show routineFinishDuration;
import 'package:eclo/features/routines/routines_messages.dart';
import 'package:eclo/features/routines/routines_store.dart';
import 'package:eclo/features/sound/sounds.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_care.dart';
import '../../support/fake_children.dart';
import '../../support/fake_missions.dart';
import '../../support/fake_routines.dart';

final child = Child(id: 'child-1', firstName: 'Léa', species: species[0], palette: palettes[1]);

/// The time the fake clock shows; tests move it on. Wednesday, in the evening routine.
var time = DateTime(2026, 12, 16, 19, 30);

/// A total past the hatching, with no stage nor accessory to celebrate in the next 30 points.
int quietTotal() {
  for (var total = stages[1].threshold; ; total++) {
    if (stagesToCelebrate(total, total + 30).isEmpty &&
        accessoriesCrossed(total, total + 30).isEmpty) {
      return total;
    }
  }
}

typedef Family = ({
  FakeChildrenRepository children,
  FakeRoutinesRepository routines,
  FakeSleepsRepository sleeps,
});

/// The app with Léa at [total] points at [at], her routines set by [prepare]; on her screen unless
/// [home].
Future<Family> openLea(
  WidgetTester tester, {
  int? total,
  DateTime? at,
  void Function(Family family)? prepare,
  bool home = false,
}) async {
  time = at ?? DateTime(2026, 12, 16, 19, 30);
  final children = FakeChildrenRepository(
    children: [child],
    totals: {child.id: total ?? quietTotal()},
  );
  final family = (
    children: children,
    routines: FakeRoutinesRepository(children),
    sleeps: FakeSleepsRepository(),
  );
  prepare?.call(family);
  await openApp(
    tester,
    auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
    children: children,
    routines: family.routines,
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

Future<void> openRoutines(WidgetTester tester) async {
  await tester.tap(find.bySemanticsLabel(RegExp('^Préparer')));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Routines'));
  await tester.pumpAndSettle();
}

Future<void> tapText(WidgetTester tester, String text) async {
  // A field still focused would scroll back to its caret.
  FocusManager.instance.primaryFocus?.unfocus();
  await tester.pumpAndSettle();
  await tester.ensureVisible(find.text(text).last);
  await tester.pumpAndSettle();
  await tester.tap(find.text(text).last);
  await tester.pumpAndSettle();
}

Future<void> tapKey(WidgetTester tester, Key key) async {
  FocusManager.instance.primaryFocus?.unfocus();
  await tester.pumpAndSettle();
  await tester.ensureVisible(find.byKey(key));
  await tester.pumpAndSettle();
  await tester.tap(find.byKey(key));
  await tester.pumpAndSettle();
}

Future<void> tickTask(WidgetTester tester, int index) async {
  await tester.ensureVisible(find.byKey(Key('routine-task-$index')));
  await tester.tap(find.byKey(Key('routine-task-$index')));
  await tester.pump();
}

void main() {
  group('prepare', () {
    testWidgets('writes a routine from « ＋ », with its rules said before anything is sent', (
      tester,
    ) async {
      final (children: _, :routines, sleeps: _) = await openLea(tester);
      await tester.tap(find.bySemanticsLabel(RegExp('^Préparer')));
      await tester.pumpAndSettle();
      expect(find.text("Aucune aujourd'hui"), findsOneWidget);
      await tester.tap(find.text('Routines'));
      await tester.pumpAndSettle();
      expect(find.text('Routines de Léa'), findsOneWidget);
      expect(find.textContaining('Pas encore de routine.'), findsOneWidget);
      await tapText(tester, 'Nouvelle routine');
      expect(find.text('Nouvelle routine'), findsOneWidget);
      await tapText(tester, 'Enregistrer');
      expect(
        find.text('Écris le nom de la routine, en $routineNameMaxLength caractères au plus.'),
        findsOneWidget,
      );
      expect(
        find.text('Écris le geste, en $routineTaskMaxLength caractères au plus.'),
        findsOneWidget,
      );
      expect(routines.routines, isEmpty);
      await tester.enterText(find.byKey(const Key('routine-name')), '  Routine   du soir ');
      await tester.enterText(find.widgetWithText(TextField, 'Geste 1'), 'Se laver les dents');
      await tapText(tester, '+ Ajouter un geste');
      await tester.enterText(find.widgetWithText(TextField, 'Geste 2'), 'Pyjama');
      // A second picture, and no Sunday.
      await tapKey(tester, const Key('routine-icon-book'));
      await tapKey(tester, const Key('routine-day-6'));
      expect(
        tester.getSemantics(find.byKey(const Key('routine-day-6'))),
        isNot(matchesSemantics(isChecked: true)),
      );
      await tapText(tester, 'Enregistrer');
      final saved = routines.routines.single;
      expect(saved.name, 'Routine du soir');
      expect(saved.icon, 'book');
      expect(saved.tasks, ['Se laver les dents', 'Pyjama']);
      expect(saved.days, toggleDay(everyDay, 6));
      expect(saved.startsMinutes, defaultRoutineStartMinutes);
      expect(saved.endsMinutes, defaultRoutineEndMinutes);
      expect(saved.points, defaultPointsPerGift);
      // Back on the list, then on « Maintenant »: it is the evening.
      expect(find.text('Routines de Léa'), findsOneWidget);
      expect(find.text(routineSummary(saved)), findsOneWidget);
      await tester.tap(find.byTooltip('Fermer'));
      await tester.pumpAndSettle();
      expect(find.text(untilText(defaultRoutineEndMinutes)), findsOneWidget);
      expect(find.text('Rien en attente. Bravo Léa !'), findsNothing);
    });

    testWidgets('says when the days or the hours are wrong, and removes a gesture', (tester) async {
      final (children: _, :routines, sleeps: _) = await openLea(tester);
      await openRoutines(tester);
      await tapText(tester, 'Nouvelle routine');
      await tester.enterText(find.byKey(const Key('routine-name')), 'Matin');
      await tester.enterText(find.widgetWithText(TextField, 'Geste 1'), 'Habillage');
      await tapText(tester, '+ Ajouter un geste');
      await tester.tap(find.byTooltip('Retirer le geste 2'));
      await tester.pumpAndSettle();
      expect(find.widgetWithText(TextField, 'Geste 2'), findsNothing);
      for (var day = 0; day < weekDays.length; day++) {
        await tapKey(tester, Key('routine-day-$day'));
      }
      // The start after the end.
      await tapKey(tester, const Key('routine-starts'));
      await tester.scrollUntilVisible(
        find.text(timeLabel(1290)),
        100,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.ensureVisible(find.text(timeLabel(1290)).last);
      await tester.pumpAndSettle();
      await tester.tap(find.text(timeLabel(1290)).last);
      await tester.pumpAndSettle();
      await tapText(tester, 'Enregistrer');
      expect(find.text('Choisis au moins un jour.'), findsOneWidget);
      expect(find.text('La routine finit après son début, le même jour.'), findsOneWidget);
      expect(routines.routines, isEmpty);
      // Gestures stop at the most a routine can have.
      for (var i = 1; i < maxRoutineTasks; i++) {
        await tapText(tester, '+ Ajouter un geste');
      }
      expect(find.text('+ Ajouter un geste'), findsNothing);
    });

    testWidgets('three routines at most, and changes or deletes one', (tester) async {
      final (children: _, :routines, sleeps: _) = await openLea(
        tester,
        prepare: (family) {
          family.routines.add(child.id, name: 'Matin', startsMinutes: 420, endsMinutes: 480);
          family.routines.add(child.id, name: 'Goûter', startsMinutes: 960, endsMinutes: 1020);
          family.routines.add(child.id);
        },
      );
      await openRoutines(tester);
      expect(find.byKey(const Key('routines-full')), findsOneWidget);
      await tapText(tester, 'Nouvelle routine');
      expect(find.text('Routines de Léa'), findsOneWidget);
      // Changing the gestures starts today's boxes afresh.
      routines.ticks.add((routineId: 'routine-3', day: localDay(time), taskIndex: 0));
      await tapText(tester, 'Routine du soir');
      expect(find.text('Modifier la routine'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'Geste 1'), 'Se brosser les dents');
      await tapText(tester, 'Enregistrer');
      expect(routines.routines.last.tasks.first, 'Se brosser les dents');
      expect(routines.ticks, isEmpty);
      // Deleted after a confirmation; a failure says so.
      await tester.tap(find.byTooltip('Supprimer Matin'));
      await tester.pumpAndSettle();
      expect(find.text('Supprimer « Matin » ?'), findsOneWidget);
      expect(find.text('Les points déjà gagnés avec cette routine restent à Léa.'), findsOneWidget);
      await tapText(tester, 'Annuler');
      expect(routines.routines, hasLength(3));
      await tester.tap(find.byTooltip('Supprimer Matin'));
      await tester.pumpAndSettle();
      routines.nextDelete = DataFailure.network;
      await tapText(tester, 'Supprimer');
      expect(find.textContaining("La routine n'a pas été supprimée."), findsOneWidget);
      await tapText(tester, 'Supprimer');
      expect(routines.routines.map((r) => r.name), ['Goûter', 'Routine du soir']);
      expect(find.byKey(const Key('routines-full')), findsNothing);
    });

    testWidgets('tells why a routine was not saved, and keeps what was typed', (tester) async {
      final (children: _, :routines, sleeps: _) = await openLea(
        tester,
        prepare: (family) => family.routines.add(child.id),
      );
      await openRoutines(tester);
      await tapText(tester, 'Routine du soir');
      routines.nextSave = SaveFailure.gone;
      await tapText(tester, 'Enregistrer');
      expect(find.text(saveMessage(SaveFailure.gone, 'Léa', maxRoutines)), findsOneWidget);
      routines.nextSave = SaveFailure.tooMany;
      await tapText(tester, 'Enregistrer');
      expect(find.text("Léa a déjà $maxRoutines routines : c'est le maximum."), findsOneWidget);
      routines.nextSave = SaveFailure.network;
      await tapText(tester, 'Enregistrer');
      expect(find.textContaining("La routine n'a pas été enregistrée."), findsOneWidget);
      expect(find.text('Modifier la routine'), findsOneWidget);
      await tapText(tester, 'Retour');
      expect(find.text('Routines de Léa'), findsOneWidget);
    });

    testWidgets('a list that cannot be read says so, and is read again', (tester) async {
      final (children: _, :routines, sleeps: _) = await openLea(
        tester,
        prepare: (family) => family.routines.nextRead = DataFailure.network,
      );
      expect(find.text("Les routines n'ont pas pu être lues."), findsOneWidget);
      await tester.tap(find.bySemanticsLabel(RegExp('^Préparer')));
      await tester.pumpAndSettle();
      expect(find.text("Les routines n'ont pas pu être lues."), findsNWidgets(2));
      await tester.tap(find.text('Routines'));
      await tester.pumpAndSettle();
      routines.add(child.id);
      await tapText(tester, 'Réessayer');
      expect(find.text('Routine du soir'), findsWidgets);
    });
  });

  group('do', () {
    testWidgets('shows from its start to its end, and ticks its boxes', (tester) async {
      final (children: _, :routines, sleeps: _) = await openLea(
        tester,
        at: DateTime(2026, 12, 16, 18, 59),
        prepare: (family) => family.routines.add(child.id),
      );
      expect(find.text('Routine du soir'), findsNothing);
      expect(find.text('Rien en attente. Bravo Léa !'), findsOneWidget);
      await wait(tester, const Duration(minutes: 1));
      expect(find.text('Routine du soir'), findsOneWidget);
      expect(find.text(pointsText(10)), findsOneWidget);
      expect(find.text("jusqu'à 21 h"), findsOneWidget);
      expect(find.text(doneText(0, 3)), findsOneWidget);
      expect(
        tester.getSize(find.byKey(const Key('routine-task-0'))).height,
        greaterThanOrEqualTo(44),
      );
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(routines.ticks.single.taskIndex, 0);
      expect(
        tester.getSemantics(find.byKey(const Key('routine-task-0'))),
        matchesSemantics(
          label: 'Se laver les dents',
          isChecked: true,
          hasCheckedState: true,
          hasTapAction: true,
        ),
      );
      expect(find.text(doneText(1, 3)), findsOneWidget);
      // Unticked again.
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(routines.ticks, isEmpty);
      // It goes at its end.
      await wait(tester, const Duration(hours: 2));
      expect(find.text('Routine du soir'), findsNothing);
    });

    testWidgets('the last box finishes it: stars, its points once they land, and « Bravo »', (
      tester,
    ) async {
      final total = quietTotal();
      final (:children, :routines, sleeps: _) = await openLea(
        tester,
        total: total,
        prepare: (family) => family.routines.add(child.id),
      );
      await tickTask(tester, 0);
      await tickTask(tester, 1);
      await tester.pumpAndSettle();
      final before = tester.widget<Creature>(find.byType(Creature).first).reactions;
      await tickTask(tester, 2);
      await tester.pump();
      expect(children.totals[child.id], total + 10);
      // The creature dances as the stars fly, to the sound of success.
      expect(tester.widget<Creature>(find.byType(Creature).first).reactions, greaterThan(before));
      expect(playedSounds.played, [Sound.success]);
      // The total waits while the stars fly.
      expect(shownTotal(tester), shortPointsText(total));
      expect(find.byKey(const Key('routine-plus')), findsOneWidget);
      expect(
        find.bySemanticsLabel('Routine terminée ! ${pointsText(10)} pour toi.'),
        findsOneWidget,
      );
      await tester.pump(routineFinishDuration);
      await tester.pumpAndSettle();
      expect(shownTotal(tester), shortPointsText(total + 10));
      expect(find.text(finishedText('Léa', 'Routine du soir', 10)), findsOneWidget);
      // Finished, its boxes stay ticked.
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(routines.ticks, hasLength(3));
      expect(routines.tickCalls, 3);
    });

    testWidgets('a box not saved stays as it was, with why', (tester) async {
      final (children: _, :routines, sleeps: _) = await openLea(
        tester,
        prepare: (family) => family.routines.add(child.id),
      );
      routines.nextTick = TickFailure.network;
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(find.text(tickNetwork), findsOneWidget);
      expect(routines.ticks, isEmpty);
      expect(find.text(doneText(0, 3)), findsOneWidget);
      routines.nextTick = TickFailure.unknown;
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(find.text(tickUnknown), findsOneWidget);
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(find.text(tickUnknown), findsNothing);
      routines.nextUntick = UntickFailure.network;
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(find.text(tickNetwork), findsOneWidget);
      expect(routines.ticks, hasLength(1));
      routines.nextUntick = UntickFailure.done;
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(find.text(tickDone), findsOneWidget);
      routines.nextUntick = UntickFailure.unknown;
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(find.text(tickUnknown), findsOneWidget);
      // Deleted on the other phone: it goes, read again.
      routines.routines.clear();
      await tickTask(tester, 1);
      await tester.pumpAndSettle();
      expect(find.text('Routine du soir'), findsNothing);
    });

    testWidgets('several stack, the earliest end first, one unfolded', (tester) async {
      await openLea(
        tester,
        prepare: (family) {
          family.routines.add(child.id, name: 'Routine du soir');
          family.routines.add(
            child.id,
            name: 'Devoirs',
            icon: 'bag',
            tasks: ['Lire', 'Écrire'],
            startsMinutes: 1110,
            endsMinutes: 1200,
          );
        },
      );
      expect(find.text('Se laver les dents'), findsNothing);
      expect(find.text('Lire'), findsOneWidget);
      expect(
        tester.getTopLeft(find.text('Devoirs')).dy,
        lessThan(tester.getTopLeft(find.text('Routine du soir')).dy),
      );
      expect(find.bySemanticsLabel('Routine du soir, ${doneText(0, 3)}, replié'), findsOneWidget);
      expect(find.text('0/3'), findsOneWidget);
      await tester.ensureVisible(
        find.bySemanticsLabel('Routine du soir, ${doneText(0, 3)}, replié'),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.bySemanticsLabel('Routine du soir, ${doneText(0, 3)}, replié'));
      await tester.pumpAndSettle();
      expect(find.text('Se laver les dents'), findsOneWidget);
      expect(find.text('Lire'), findsNothing);
      expect(find.bySemanticsLabel('Devoirs, ${doneText(0, 2)}, replié'), findsOneWidget);
    });

    testWidgets('a finished one stays unfolded, the next one opens', (tester) async {
      await openLea(
        tester,
        prepare: (family) {
          family.routines.add(child.id, tasks: ['Pyjama']);
          family.routines.add(child.id, name: 'Câlin', tasks: ['Bisou'], endsMinutes: 1320);
        },
      );
      await tickTask(tester, 0);
      await tester.pump(routineFinishDuration);
      await tester.pumpAndSettle();
      expect(find.text(finishedText('Léa', 'Routine du soir', 10)), findsOneWidget);
      expect(find.text('Bisou'), findsOneWidget);
    });

    testWidgets('a box ticked on the other phone shows, and an egg has routines', (tester) async {
      final (children: _, :routines, sleeps: _) = await openLea(
        tester,
        total: 0,
        prepare: (family) => family.routines.add(child.id),
      );
      expect(find.text('Routine du soir'), findsOneWidget);
      routines.ticks.add((routineId: 'routine-1', day: localDay(time), taskIndex: 1));
      routines.otherPhone();
      await tester.pump(routinesRefreshDelay);
      await tester.pumpAndSettle();
      expect(find.text(doneText(1, 3)), findsOneWidget);
    });

    testWidgets('the card stays while the creature sleeps, and its boxes still tick', (
      tester,
    ) async {
      final (children: _, :routines, sleeps: _) = await openLea(
        tester,
        prepare: (family) {
          family.routines.add(child.id);
          family.sleeps.sleeps[child.id] = true;
        },
      );
      final night = Theme.of(tester.element(find.byKey(const Key('total'))));
      expect(night.colorScheme.brightness, Brightness.dark);
      expect(find.text('Routine du soir'), findsOneWidget);
      await tickTask(tester, 0);
      await tester.pumpAndSettle();
      expect(routines.ticks, hasLength(1));
      expect(find.text(doneText(1, 3)), findsOneWidget);
    });

    testWidgets('a routine finished past a stage: its celebration follows the stars', (
      tester,
    ) async {
      final (:children, routines: _, sleeps: _) = await openLea(
        tester,
        total: stages[2].threshold - 5,
        prepare: (family) => family.routines.add(child.id, tasks: ['Pyjama']),
      );
      await tickTask(tester, 0);
      expect(find.byType(EvolutionCelebration), findsNothing);
      await tester.pump(routineFinishDuration);
      await tester.pump();
      expect(find.byType(EvolutionCelebration), findsOneWidget);
      expect(children.totals[child.id], stages[2].threshold + 5);
    });

    testWidgets('« Maintenant »: the bubble\'s mission, then the routines, then the others', (
      tester,
    ) async {
      time = DateTime(2026, 12, 16, 19, 30);
      final children = FakeChildrenRepository(children: [child], totals: {child.id: quietTotal()});
      final routines = FakeRoutinesRepository(children)..add(child.id);
      final missions = FakeMissionsRepository(children, clock: () => time)
        ..running(child.id, title: 'Ranger ta chambre', left: const Duration(minutes: 10))
        ..running(child.id, title: 'Mettre la table', left: const Duration(minutes: 50));
      await openApp(
        tester,
        auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
        children: children,
        routines: routines,
        missions: missions,
        clock: () => time,
      );
      await tester.tap(find.text(child.firstName));
      await tester.pumpAndSettle();
      double top(Finder finder) => tester.getTopLeft(finder.last).dy;
      final bubble = top(find.text('Ranger ta chambre'));
      final routine = top(find.text('Routine du soir'));
      final other = top(find.text('Mettre la table'));
      expect(bubble, lessThan(routine));
      expect(routine, lessThan(other));
    });

    testWidgets('changing the gestures empties today\'s boxes on screen at once', (tester) async {
      await openLea(
        tester,
        prepare: (family) {
          family.routines.add(child.id);
          family.routines.ticks.add((routineId: 'routine-1', day: localDay(time), taskIndex: 0));
          family.routines.forgetTicks = false;
        },
      );
      expect(find.text(doneText(1, 3)), findsOneWidget);
      await openRoutines(tester);
      await tapText(tester, 'Routine du soir');
      await tester.enterText(find.widgetWithText(TextField, 'Geste 1'), 'Se brosser les dents');
      await tapText(tester, 'Enregistrer');
      await tester.tap(find.byTooltip('Fermer'));
      await tester.pumpAndSettle();
      expect(find.text(doneText(0, 3)), findsOneWidget);
    });

    testWidgets('the home card tells the routine going on, beside a mission', (tester) async {
      time = DateTime(2026, 12, 16, 19, 30);
      final children = FakeChildrenRepository(children: [child], totals: {child.id: 0});
      final routines = FakeRoutinesRepository(children)..add(child.id);
      routines.ticks.add((routineId: 'routine-1', day: localDay(time), taskIndex: 0));
      final missions = FakeMissionsRepository(children, clock: () => time)..running(child.id);
      await openApp(
        tester,
        auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
        children: children,
        routines: routines,
        missions: missions,
        clock: () => time,
      );
      expect(find.byKey(const Key('missions-running')), findsOneWidget);
      expect(find.text(routineProgressText(1, 3)), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp('Routine : 1/3')), findsOneWidget);
    });
  });
}
