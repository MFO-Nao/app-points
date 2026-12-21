import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/points_repository.dart';
import 'package:eclo/domain/history.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_children.dart';
import '../../support/fake_points.dart';

final child = Child(id: 'child-1', firstName: 'Léa', species: species[1], palette: palettes[2]);

/// The phone's clock, moved by the tests.
var now = DateTime(2026, 12, 9, 16);

/// The app on Léa's history; [before] fills her points first.
Future<({FakeChildrenRepository children, FakePointsRepository points})> openHistory(
  WidgetTester tester, {
  void Function(FakePointsRepository points)? before,
}) async {
  now = DateTime(2026, 12, 9, 16);
  final children = FakeChildrenRepository(children: [child], totals: {});
  final points = FakePointsRepository(children, clock: () => now);
  before?.call(points);
  await openApp(
    tester,
    auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
    children: children,
    points: points,
    clock: () => now,
  );
  await tester.tap(find.text(child.firstName));
  await tester.pumpAndSettle();
  await tester.tap(find.text('Historique'));
  await tester.pumpAndSettle();
  return (children: children, points: points);
}

Finder undoButton() => find.widgetWithText(OutlinedButton, 'Annuler');

Future<void> back(WidgetTester tester) async {
  await tester.binding.handlePopRoute();
  await tester.pumpAndSettle();
}

String total(WidgetTester tester) => tester.widget<Text>(find.byKey(const Key('total'))).data!;

void main() {
  sameTotal();

  testWidgets('lists the points newest first, with why, when and who', (tester) async {
    await openHistory(
      tester,
      before: (points) {
        points.record(
          child.id,
          3,
          categoryId: 'heart',
          by: Giver.unknown,
          givenAt: DateTime(2026, 12, 7, 18),
        );
        points.record(
          child.id,
          2,
          reason: 'Lire',
          categoryId: 'mission',
          by: Giver.other,
          givenAt: DateTime(2026, 12, 8, 9, 5),
        );
        points.record(
          child.id,
          5,
          reason: 'A mis la table',
          givenAt: DateTime(2026, 12, 9, 15, 58),
        );
      },
    );

    expect(find.text('Historique de Léa'), findsOneWidget);
    final reasons = ['A mis la table', 'Mission : lire', 'Coup de cœur'];
    final tops = [for (final reason in reasons) tester.getTopLeft(find.text(reason)).dy];
    expect(tops, orderedEquals([...tops]..sort()));
    expect(find.text("Aujourd'hui 15:58 · Toi"), findsOneWidget);
    expect(find.text("Hier 09:05 · L'autre parent"), findsOneWidget);
    expect(find.text('lun. 7 déc. 18:00 · Un parent'), findsOneWidget);
    expect(find.text('+5'), findsOneWidget);
    // Only my point, still in its window, can be undone.
    expect(undoButton(), findsOneWidget);
    expect(find.bySemanticsLabel('Annuler A mis la table, +5'), findsOneWidget);
  });

  testWidgets('says when a child has no points yet', (tester) async {
    await openHistory(tester);
    expect(find.text('Pas encore de points pour Léa.'), findsOneWidget);
    expect(undoButton(), findsNothing);
  });

  testWidgets('undoes a point given by mistake: gone, and the total goes down', (tester) async {
    final (:children, :points) = await openHistory(
      tester,
      before: (points) {
        points.record(child.id, 4, reason: 'Avant');
        points.record(child.id, 5, reason: 'Erreur');
      },
    );
    await tester.tap(undoButton().first);
    await tester.pumpAndSettle();

    expect(points.undone, hasLength(1));
    expect(find.text('Erreur'), findsNothing);
    expect(find.text('Avant'), findsOneWidget);
    expect(children.totals[child.id], 4);
    await back(tester);
    expect(total(tester), '4 pts');
  });

  testWidgets('sends one undo for a double tap', (tester) async {
    final (children: _, :points) = await openHistory(
      tester,
      before: (points) => points.record(child.id, 5, reason: 'Erreur'),
    );
    points.undoHold = Completer<void>();
    await tester.tap(undoButton());
    await tester.pump();
    await tester.tap(undoButton(), warnIfMissed: false);
    await tester.pump();
    points.undoHold!.complete();
    await tester.pumpAndSettle();
    expect(points.undone, hasLength(1));
  });

  testWidgets('never offers to undo a care, nor once the window is over', (tester) async {
    await openHistory(
      tester,
      before: (points) {
        points.record(child.id, 1, categoryId: 'meal');
        points.record(child.id, 5, reason: 'Erreur');
      },
    );
    expect(find.text('A mangé'), findsOneWidget);
    expect(undoButton(), findsOneWidget);

    // The button goes away by itself when its window closes.
    now = now.add(const Duration(minutes: undoWindowMinutes));
    await tester.pump(const Duration(minutes: undoWindowMinutes, seconds: 1));
    expect(undoButton(), findsNothing);
  });

  testWidgets('explains an undo refused, and keeps the point', (tester) async {
    final (children: _, :points) = await openHistory(
      tester,
      before: (points) => points.record(child.id, 5, reason: 'Erreur'),
    );
    for (final failure in UndoFailure.values) {
      points.nextUndo = failure;
      await tester.tap(undoButton());
      await tester.pumpAndSettle();
      expect(find.text(_undoMessage(failure)), findsOneWidget);
      expect(find.text('Erreur'), findsOneWidget);
    }

    // Too late on the server's clock: the window is over here too.
    now = now.add(const Duration(minutes: undoWindowMinutes));
    await tester.tap(undoButton());
    await tester.pumpAndSettle();
    expect(find.text('Trop tard pour annuler ce point.'), findsOneWidget);
    expect(undoButton(), findsNothing);
  });

  testWidgets('shows the points given on the other phone as they come', (tester) async {
    final (children: _, :points) = await openHistory(tester);
    points.otherGives(child.id, 7, 'A aidé son frère');
    await tester.pumpAndSettle();
    expect(find.text('A aidé son frère'), findsOneWidget);
    expect(find.textContaining("L'autre parent"), findsOneWidget);
    expect(undoButton(), findsNothing);
  });

  testWidgets('reads older points page by page', (tester) async {
    await openHistory(
      tester,
      before: (points) {
        for (var n = 0; n <= historyPageSize; n++) {
          points.record(child.id, 1, reason: 'Point $n', givenAt: DateTime(2026, 12, 1, 8, n));
        }
      },
    );
    expect(find.text('Point 0', skipOffstage: false), findsNothing);
    await tester.scrollUntilVisible(button('Voir plus'), 300);
    await tap(tester, 'Voir plus');
    await tester.scrollUntilVisible(find.text('Point 0'), 200);
    expect(find.text('Point 0'), findsOneWidget);
    expect(button('Voir plus'), findsNothing);
  });

  testWidgets('explains a failed read and tries again', (tester) async {
    await openHistory(
      tester,
      before: (points) {
        points.record(child.id, 5, reason: 'Merci');
        points.nextHistory = DataFailure.network;
      },
    );
    expect(find.text('Merci'), findsNothing);
    await tap(tester, 'Réessayer');
    expect(find.text('Merci'), findsOneWidget);
  });

  testWidgets('a read that fails in the background keeps the list', (tester) async {
    final (:children, :points) = await openHistory(
      tester,
      before: (points) => points.record(child.id, 5, reason: 'Merci'),
    );
    points.nextHistory = DataFailure.network;
    children.otherPhone(totals: {child.id: 9});
    await tester.pumpAndSettle();
    expect(find.text('Merci'), findsOneWidget);
    expect(find.text('Réessayer'), findsNothing);
  });
}

String _undoMessage(UndoFailure failure) => switch (failure) {
  UndoFailure.network => "Pas de connexion : le point n'est pas annulé. Réessaie.",
  UndoFailure.unknown => "Un problème est survenu : le point n'est pas annulé. Réessaie.",
  UndoFailure.tooLate => 'Trop tard pour annuler ce point.',
};

void sameTotal() {
  testWidgets('follows a point undone and another of the same value given elsewhere', (
    tester,
  ) async {
    final (:children, :points) = await openHistory(
      tester,
      before: (points) => points.record(child.id, 5, reason: 'Ancien', by: Giver.other),
    );
    points.events[child.id]!.clear();
    points.record(child.id, 5, reason: 'Nouveau', by: Giver.other);
    children.otherPhone(totals: {child.id: 5});
    await tester.pumpAndSettle();
    expect(find.text('Ancien'), findsNothing);
    expect(find.text('Nouveau'), findsOneWidget);
  });
}
