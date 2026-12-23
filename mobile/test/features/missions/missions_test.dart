import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/missions_repository.dart';
import 'package:eclo/domain/mission.dart';
import 'package:eclo/domain/points_text.dart';
import 'package:eclo/features/history/clock.dart' show nowTick;
import 'package:eclo/features/missions/child_missions.dart';
import 'package:eclo/features/missions/launch_mission_sheet.dart';
import 'package:eclo/features/missions/missions_store.dart';
import 'package:eclo/features/sound/sounds.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_children.dart';
import '../../support/fake_missions.dart';

final child = Child(id: 'child-1', firstName: 'Léa', species: species[1], palette: palettes[2]);

/// The time the fake clock shows; tests move it on.
var time = DateTime(2026, 12, 16, 10);

/// The app on Léa's screen with [total] points and the missions [prepare] sets.
Future<({FakeChildrenRepository children, FakeMissionsRepository missions})> openLea(
  WidgetTester tester, {
  int total = 0,
  void Function(FakeMissionsRepository missions)? prepare,
}) async {
  time = DateTime(2026, 12, 16, 10);
  final children = FakeChildrenRepository(children: [child], totals: {child.id: total});
  final missions = FakeMissionsRepository(children, clock: () => time);
  prepare?.call(missions);
  await openApp(
    tester,
    auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
    children: children,
    missions: missions,
    clock: () => time,
  );
  await tester.tap(find.text(child.firstName));
  await tester.pumpAndSettle();
  return (children: children, missions: missions);
}

/// Moves the clock on by [by], as the phone would.
Future<void> wait(WidgetTester tester, Duration by) async {
  time = time.add(by);
  await tester.pump(by);
  await tester.pumpAndSettle();
}

Future<void> openPrepare(WidgetTester tester) async {
  await tester.tap(find.bySemanticsLabel(RegExp('^Préparer')));
  await tester.pumpAndSettle();
}

Future<void> openLaunch(WidgetTester tester) async {
  await openPrepare(tester);
  await tester.tap(find.text('Lancer une mission'));
  await tester.pumpAndSettle();
}

String shownTotal(WidgetTester tester) => tester.widget<Text>(find.byKey(const Key('total'))).data!;

Future<void> done(WidgetTester tester) async {
  await tester.ensureVisible(find.byKey(const Key('mission-done')));
  await tester.tap(find.byKey(const Key('mission-done')));
}

void main() {
  testWidgets('launches a mission from « ＋ »: it shows in the bubble and on the home screen', (
    tester,
  ) async {
    final (children: _, :missions) = await openLea(tester);
    expect(find.text('Rien en attente. Bravo Léa !'), findsOneWidget);
    await openLaunch(tester);
    expect(find.text('Lancer une mission'), findsOneWidget);

    // Nothing is sent without a mission to do.
    await tap(tester, 'Lancer');
    expect(find.text('Écris la mission, en 60 caractères au plus.'), findsOneWidget);
    expect(missions.missions, isEmpty);

    await tester.enterText(find.byType(TextField), '  Ranger   ta chambre ');
    await tester.tap(find.text(durationLabel(missionDurationsMinutes.first)));
    await tester.pump();
    await tap(tester, 'Lancer');

    final saved = missions.missions.single;
    expect(saved.title, 'Ranger ta chambre');
    expect(saved.durationMinutes, missionDurationsMinutes.first);
    expect(saved.points, defaultPointsPerGift);
    expect(find.text('Lancer une mission'), findsNothing);
    expect(find.text('Ranger ta chambre'), findsOneWidget);
    expect(
      find.text(
        '${pointsText(defaultPointsPerGift)} · '
        '${remainingText(saved.endsAt, time)}',
      ),
      findsOneWidget,
    );
    expect(find.text('Mission accomplie ?'), findsOneWidget);
    expect(find.text('Rien en attente. Bravo Léa !'), findsNothing);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text(runningCountText(1)), findsOneWidget);
  });

  testWidgets('a failed launch keeps the sheet and what was chosen', (tester) async {
    final (children: _, :missions) = await openLea(tester);
    await openLaunch(tester);
    await tester.enterText(find.byType(TextField), 'Lire');
    missions.nextLaunch = LaunchFailure.network;
    await tap(tester, 'Lancer');
    expect(find.text("Pas de connexion : la mission n'est pas lancée. Réessaie."), findsOneWidget);
    expect(find.text('Lire'), findsOneWidget);
    await tap(tester, 'Lancer');
    expect(missions.missions, hasLength(1));
  });

  testWidgets('at the most missions running, launching says why it waits', (tester) async {
    await openLea(
      tester,
      prepare: (missions) {
        for (var i = 0; i < maxRunningMissions; i++) {
          missions.running(child.id, title: 'Mission $i');
        }
      },
    );
    await openPrepare(tester);
    expect(
      find.text(
        "${runningCountText(maxRunningMissions)} : c'est le maximum. "
        "Attends qu'une mission se termine.",
      ),
      findsOneWidget,
    );
    await tester.tap(find.text('Lancer une mission'));
    await tester.pumpAndSettle();
    expect(find.text('Préparer'), findsOneWidget);
    expect(find.byType(LaunchMissionSheet), findsNothing);
  });

  testWidgets('« ✓ Fait » bursts the bubble, then the points come, once, and the next mission '
      'takes its place', (tester) async {
    final haptics = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
      call,
    ) async {
      if (call.method == 'HapticFeedback.vibrate') haptics.add(call.arguments);
      return null;
    });
    final (:children, :missions) = await openLea(
      tester,
      total: 3,
      prepare: (missions) {
        missions
          ..running(child.id, title: 'Ranger ta chambre', points: 20)
          ..running(child.id, title: 'Lire', left: const Duration(hours: 2));
      },
    );
    expect(find.text('Lire'), findsOneWidget);

    await done(tester);
    await tester.pump();
    await tester.tap(find.byKey(const Key('mission-done')), warnIfMissed: false);
    await tester.pump();
    expect(missions.completions, 1);
    expect(playedSounds.played, [Sound.success]);
    expect(haptics, ['HapticFeedbackType.lightImpact']);
    // The total waits for the burst.
    expect(shownTotal(tester), '3 pts');
    expect(children.totals[child.id], 23);

    await tester.pump(burstDuration);
    await tester.pumpAndSettle();
    expect(shownTotal(tester), '23 pts');
    expect(find.text('Ranger ta chambre'), findsNothing);
    expect(find.text('Mission accomplie ?'), findsOneWidget);
    expect(find.textContaining('Lire'), findsWidgets);
  });

  testWidgets('a mission done elsewhere or failing to send keeps its points, with a message', (
    tester,
  ) async {
    final (children: _, :missions) = await openLea(
      tester,
      prepare: (missions) => missions.running(child.id),
    );
    missions.nextComplete = CompleteFailure.network;
    await done(tester);
    await tester.pumpAndSettle();
    expect(
      find.text('Pas de connexion : les points ne sont pas donnés. Réessaie.'),
      findsOneWidget,
    );
    expect(find.text('Mission accomplie ?'), findsOneWidget);

    // Withdrawn on the other phone meanwhile: the message stays, the mission has left.
    missions.missions.clear();
    await done(tester);
    await tester.pumpAndSettle();
    expect(find.text('Cette mission a été retirée.'), findsOneWidget);
    expect(find.text('Rien en attente. Bravo Léa !'), findsOneWidget);
  });

  testWidgets('once its time is over, no point moves; it is relaunched or closed', (tester) async {
    final (:children, :missions) = await openLea(
      tester,
      total: 5,
      prepare: (missions) => missions.running(child.id, left: const Duration(minutes: 2)),
    );
    expect(find.textContaining('encore 2 min'), findsOneWidget);

    await wait(tester, const Duration(minutes: 2));
    expect(find.text('Le temps est passé'), findsOneWidget);
    expect(find.textContaining('· Le temps est passé'), findsOneWidget);
    expect(find.byKey(const Key('mission-done')), findsNothing);
    expect(children.totals[child.id], 5);
    expect(find.textContaining('échec'), findsNothing);

    await tap(tester, 'Relancer');
    expect(missions.missions.single.endsAt.isAfter(time), isTrue);
    expect(find.text('Mission accomplie ?'), findsOneWidget);

    await wait(tester, const Duration(hours: 1));
    await tester.ensureVisible(find.text('Fermer'));
    await tester.tap(find.text('Fermer'));
    await tester.pumpAndSettle();
    expect(missions.missions, isEmpty);
    expect(find.text('Rien en attente. Bravo Léa !'), findsOneWidget);
  });

  testWidgets('relaunching waits while the most missions are running', (tester) async {
    await openLea(
      tester,
      prepare: (missions) {
        missions.running(child.id, title: 'Passée', left: const Duration(minutes: -5));
        for (var i = 0; i < maxRunningMissions; i++) {
          missions.running(child.id, title: 'Mission $i');
        }
      },
    );
    await tester.ensureVisible(find.text('Passée'));
    await tester.tap(find.text('Passée'));
    await tester.pumpAndSettle();
    expect(find.text('Le temps est passé'), findsOneWidget);
    expect(
      find.text("Assez de missions en cours : attends qu'une se termine pour relancer."),
      findsOneWidget,
    );
    expect(tester.widget<ButtonStyleButton>(button('Relancer')).onPressed, isNull);
  });

  testWidgets('a parent withdraws a mission after confirming, and no point moves', (tester) async {
    final (:children, :missions) = await openLea(
      tester,
      total: 4,
      prepare: (missions) => missions.running(child.id),
    );
    await tap(tester, 'Retirer la mission');
    expect(find.text('Retirer cette mission ? Aucun point ne bouge.'), findsOneWidget);
    await tap(tester, 'Garder');
    expect(missions.missions, hasLength(1));

    await tap(tester, 'Retirer la mission');
    missions.nextWithdraw = DataFailure.network;
    await tap(tester, 'Oui, retirer');
    expect(find.text("Pas de connexion : la mission n'est pas retirée. Réessaie."), findsOneWidget);

    await tap(tester, 'Oui, retirer');
    expect(missions.missions, isEmpty);
    expect(children.totals[child.id], 4);
    expect(find.text('Rien en attente. Bravo Léa !'), findsOneWidget);
  });

  testWidgets('another mission touched goes in the bubble', (tester) async {
    await openLea(
      tester,
      prepare: (missions) {
        missions
          ..running(child.id, title: 'Ranger ta chambre')
          ..running(child.id, title: 'Lire', left: const Duration(hours: 2));
      },
    );
    expect(find.bySemanticsLabel(RegExp('^Lire, encore')), findsOneWidget);
    await tester.ensureVisible(find.bySemanticsLabel(RegExp('^Lire, encore')));
    await tester.tap(find.bySemanticsLabel(RegExp('^Lire, encore')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Lire ·'), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('^Ranger ta chambre, encore')), findsOneWidget);
  });

  testWidgets('a mission launched on the other phone arrives live', (tester) async {
    final (children: _, :missions) = await openLea(tester);
    missions
      ..running(child.id, title: 'Mettre la table')
      ..otherPhone();
    await tester.pump(missionsRefreshDelay);
    await tester.pumpAndSettle();
    expect(find.text('Mettre la table'), findsOneWidget);
  });

  testWidgets('missions that cannot be read say so, and are read again on demand', (tester) async {
    final (children: _, :missions) = await openLea(
      tester,
      prepare: (missions) {
        missions
          ..nextRead = DataFailure.network
          ..running(child.id);
      },
    );
    expect(find.text("Les missions n'ont pas pu être lues."), findsOneWidget);
    expect(find.text('Rien en attente. Bravo Léa !'), findsNothing);
    await openPrepare(tester);
    expect(find.text("Les missions n'ont pas pu être lues."), findsNWidgets(2));
    await tester.tap(find.byTooltip('Fermer'));
    await tester.pumpAndSettle();
    await tap(tester, 'Réessayer');
    expect(find.text('Mission accomplie ?'), findsOneWidget);
    expect(missions.reads, 2);
  });

  testWidgets('the home card stops counting a mission once its time is over', (tester) async {
    await openLea(
      tester,
      prepare: (missions) => missions.running(child.id, left: const Duration(seconds: 15)),
    );
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text(runningCountText(1)), findsOneWidget);
    await wait(tester, nowTick * 2);
    expect(find.byKey(const Key('missions-running')), findsNothing);
  });

  testWidgets('launching while the card is busy is sent, and the sheet closes once saved', (
    tester,
  ) async {
    final (children: _, :missions) = await openLea(
      tester,
      prepare: (missions) => missions.running(child.id),
    );
    missions.hold = Completer<void>();
    await done(tester);
    await tester.pump();
    await openLaunch(tester);
    await tester.enterText(find.byType(TextField), 'Lire');
    await tester.tap(button('Lancer'));
    await tester.pump();
    expect(find.byType(LaunchMissionSheet), findsOneWidget);
    missions.hold!.complete();
    await tester.pump(burstDuration);
    await tester.pumpAndSettle();
    expect(missions.completions, 1);
    expect(find.byType(LaunchMissionSheet), findsNothing);
    expect(missions.missions.where((m) => m.title == 'Lire'), hasLength(1));
  });

  testWidgets('VoiceOver reads the mission, its points and its time, never the species of an egg', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await openLea(tester, prepare: (missions) => missions.running(child.id, points: 7));
    final bubble = tester.getSemantics(find.bySemanticsLabel('Mission'));
    expect(bubble.value, 'Ranger ta chambre, ${pointsText(7)}, encore 30 min');
    expect(bubble.value, isNot(contains(child.species.label.toLowerCase())));
    expect(find.bySemanticsLabel('Fait : mission accomplie'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('a mission held while sent cannot be done twice', (tester) async {
    final (children: _, :missions) = await openLea(
      tester,
      prepare: (missions) => missions.running(child.id),
    );
    missions.hold = Completer<void>();
    await done(tester);
    await tester.pump();
    expect(find.text('Bravo…'), findsOneWidget);
    await tester.tap(find.text('Bravo…'), warnIfMissed: false);
    missions.hold!.complete();
    await tester.pump(burstDuration);
    await tester.pumpAndSettle();
    expect(missions.completions, 1);
  });
}
