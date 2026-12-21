import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/domain/points_text.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_children.dart';

Child child(String id, String firstName, {int kind = 0, int palette = 0}) =>
    Child(id: id, firstName: firstName, species: species[kind], palette: palettes[palette]);

/// The card of [firstName], as VoiceOver reads it.
Finder card(String firstName) => find.bySemanticsLabel(RegExp('^${RegExp.escape(firstName)}, '));

Future<void> fillNewChild(
  WidgetTester tester,
  String firstName, {
  int kind = 0,
  int palette = 0,
}) async {
  await tester.enterText(find.byType(TextField), firstName);
  for (final choice in [species[kind].eggLabel, palettes[palette].label]) {
    await tester.ensureVisible(find.bySemanticsLabel(choice));
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel(choice));
  }
  await tester.pumpAndSettle();
}

FakeAuthRepository signedIn() => FakeAuthRepository(initial: const SignedIn('parent@example.com'));

void main() {
  testWidgets('a family without children is invited to add the first', (tester) async {
    await openApp(tester, auth: signedIn());
    expect(find.text('Ajoute ton premier enfant : il choisira la couleur de son œuf.'), findsOne);
    expect(button('Ajouter un enfant'), findsOneWidget);
  });

  testWidgets('each child shows their creature, first name, stage and total', (tester) async {
    final second = stages[1];
    await openApp(
      tester,
      auth: signedIn(),
      children: FakeChildrenRepository(
        children: [child('child-1', 'Léa'), child('child-2', 'Tom', kind: 1, palette: 2)],
        totals: {'child-2': second.threshold},
      ),
    );
    expect(find.text('Léa'), findsOneWidget);
    expect(find.text('${stages.first.label} · ${shortPointsText(0)}'), findsOneWidget);
    expect(find.text('${second.label} · ${shortPointsText(second.threshold)}'), findsOneWidget);
    expect(
      tester.getSemantics(card('Tom')).label,
      startsWith('Tom, ${second.label.toLowerCase()}, ${pointsText(second.threshold)}. '),
    );
    expect(tester.getSemantics(card('Léa')).label, contains('Encore '));
  });

  testWidgets('a new child is added with their egg and colour, and shows at once', (tester) async {
    final children = FakeChildrenRepository(children: [child('child-1', 'Léa')]);
    await openApp(tester, auth: signedIn(), children: children);
    await tap(tester, 'Ajouter un enfant');
    expect(find.text('Nouvel œuf'), findsOneWidget);
    expect(find.text("Le type d'œuf et sa couleur ne pourront plus changer."), findsOneWidget);
    // Only the kinds of egg are read, never the species inside.
    for (final kind in species) {
      expect(find.bySemanticsLabel(kind.eggLabel), findsOneWidget);
      expect(find.bySemanticsLabel(kind.label), findsNothing);
    }

    await fillNewChild(tester, '  Tom  ', kind: 2, palette: 3);
    expect(
      tester.getSemantics(find.bySemanticsLabel(species[2].eggLabel)),
      isSemantics(isChecked: true),
    );
    expect(
      tester.getSemantics(find.bySemanticsLabel(palettes[3].label)),
      isSemantics(isChecked: true),
    );
    await tap(tester, "Créer l'œuf");

    expect(find.text('Nouvel œuf'), findsNothing);
    expect(find.text('Tom'), findsOneWidget);
    final added = children.children.last;
    expect((added.firstName, added.species, added.palette), ('Tom', species[2], palettes[3]));
  });

  testWidgets('the form waits, then explains what went wrong', (tester) async {
    final children = FakeChildrenRepository();
    await openApp(tester, auth: signedIn(), children: children);
    await tap(tester, 'Ajouter un enfant');

    await tap(tester, "Créer l'œuf");
    expect(find.text('Écris le prénom (30 caractères au plus).'), findsOneWidget);

    await fillNewChild(tester, 'Léa');
    children.nextAdd = NewChildFailure.tooManyChildren;
    await tap(tester, "Créer l'œuf");
    expect(find.text("La famille a déjà 20 enfants : impossible d'en ajouter un autre."), findsOne);

    children.nextAdd = NewChildFailure.network;
    await tap(tester, "Créer l'œuf");
    expect(find.text('Pas de connexion. Vérifie le réseau et réessaie.'), findsOneWidget);

    children.hold = Completer<void>();
    await tester.tap(button("Créer l'œuf"));
    await tester.pump();
    expect(find.text('Création…'), findsOneWidget);
    // A second touch while it waits adds nothing more.
    await tester.tap(button('Création…'));
    children.hold!.complete();
    await tester.pumpAndSettle();
    expect(find.text('Léa'), findsOneWidget);
    expect(children.children, hasLength(1));
  });

  testWidgets("a child added on the other parent's phone appears without a touch", (tester) async {
    final children = FakeChildrenRepository(children: [child('child-1', 'Léa')]);
    await openApp(tester, auth: signedIn(), children: children);
    expect(children.watchers, hasLength(1));

    children.otherPhone(child: child('child-2', 'Tom'), totals: {'child-1': 3});
    await tester.pumpAndSettle();
    expect(find.text('Tom'), findsOneWidget);
    expect(find.text('${stages.first.label} · ${shortPointsText(3)}'), findsOneWidget);
  });

  testWidgets('the list is read again when the app comes back to the foreground', (tester) async {
    final children = FakeChildrenRepository(children: [child('child-1', 'Léa')]);
    await openApp(tester, auth: signedIn(), children: children);
    final reads = children.reads;
    children.children.add(child('child-2', 'Tom'));
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(children.reads, reads + 1);
    expect(find.text('Tom'), findsOneWidget);
  });

  testWidgets('children that cannot be read say why, and « Réessayer » reads them again', (
    tester,
  ) async {
    final children = FakeChildrenRepository(children: [child('child-1', 'Léa')])
      ..nextRead = DataFailure.unknown;
    await openApp(tester, auth: signedIn(), children: children);
    expect(find.text('Un problème est survenu. Réessaie dans un instant.'), findsOneWidget);
    await tap(tester, 'Réessayer');
    expect(find.text('Léa'), findsOneWidget);
  });

  testWidgets('a failed read in the background keeps the children shown', (tester) async {
    final children = FakeChildrenRepository(children: [child('child-1', 'Léa')]);
    await openApp(tester, auth: signedIn(), children: children);
    children.nextRead = DataFailure.network;
    children.otherPhone();
    await tester.pumpAndSettle();
    expect(find.text('Léa'), findsOneWidget);
    expect(find.text('Pas de connexion. Vérifie le réseau et réessaie.'), findsNothing);
  });

  testWidgets('leaving the family screen stops listening to the other phone', (tester) async {
    final children = FakeChildrenRepository();
    final (:auth, family: _) = await openApp(tester, auth: signedIn(), children: children);
    await auth.signOut();
    await tester.pumpAndSettle();
    expect(children.watchers, isEmpty);
    expect(children.stopped, 1);
  });
}
