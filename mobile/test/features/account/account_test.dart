import 'package:eclo/config/game.dart';
import 'package:eclo/data/account_repository.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/family_repository.dart';
import 'package:eclo/features/account/account_page.dart';
import 'package:eclo/features/auth/auth_messages.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_account.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_children.dart';
import '../../support/fake_family.dart';
import '../../support/fake_seen.dart';

final lea = Child(id: 'child-1', firstName: 'Léa', species: species[0], palette: palettes[0]);
final leo = Child(id: 'child-2', firstName: 'Léo', species: species[1], palette: palettes[1]);

typedef Opened = ({
  FakeChildrenRepository children,
  FakeFamilyRepository family,
  FakeAccountRepository account,
  FakeAuthRepository auth,
});

/// The settings of a parent with Léa and Léo, alone in their family unless [parents].
Future<Opened> openTheSettings(
  WidgetTester tester, {
  int parents = 1,
  List<Child>? kids,
  MemoryStorage? sounds,
  FakeAuthRepository? signedIn,
}) async {
  final children = FakeChildrenRepository(
    children: kids ?? [lea, leo],
    totals: {lea.id: 12, leo.id: 30},
  );
  final family = FakeFamilyRepository(
    family: Family(id: 'family-1', code: 'ABC234', parentCount: parents),
  );
  final account = FakeAccountRepository(children, family);
  final auth = signedIn ?? FakeAuthRepository(initial: const SignedIn('parent@example.com'));
  await openApp(
    tester,
    auth: auth,
    family: family,
    children: children,
    account: account,
    sounds: sounds,
  );
  await openSettings(tester);
  return (children: children, family: family, account: account, auth: auth);
}

Future<void> tapKey(WidgetTester tester, Key key) async {
  FocusManager.instance.primaryFocus?.unfocus();
  await tester.pumpAndSettle();
  await tester.ensureVisible(find.byKey(key));
  await tester.pumpAndSettle();
  await tester.tap(find.byKey(key));
  await tester.pumpAndSettle();
}

Future<void> confirm(WidgetTester tester, String word, String action) async {
  await tester.enterText(find.byKey(const Key('confirm-word')), word);
  await tester.pumpAndSettle();
  FocusManager.instance.primaryFocus?.unfocus();
  await tap(tester, action);
}

void main() {
  test('the names of the children read as a sentence', () {
    expect(namesText([]), '');
    expect(namesText(['Léa']), 'Léa');
    expect(namesText(['Léa', 'Léo']), 'Léa et Léo');
    expect(namesText(['Léa', 'Léo', 'Lou']), 'Léa, Léo et Lou');
  });

  group('sounds', () {
    testWidgets('on by default, switched off for this phone, and kept', (tester) async {
      final storage = MemoryStorage();
      await openTheSettings(tester, sounds: storage);
      expect(find.text('Sur ce téléphone'), findsOneWidget);
      expect(tester.widget<SwitchListTile>(find.byKey(const Key('sounds'))).value, isTrue);
      await tapKey(tester, const Key('sounds'));
      expect(tester.widget<SwitchListTile>(find.byKey(const Key('sounds'))).value, isFalse);
      expect(storage.value, 'off');
      // VoiceOver reads a switch, its name and its state.
      final semantics = tester.ensureSemantics();
      expect(
        tester.getSemantics(find.byType(Switch)),
        isSemantics(hasToggledState: true, isToggled: false),
      );
      expect(find.bySemanticsLabel(RegExp('^Sons')), findsWidgets);
      semantics.dispose();
    });

    testWidgets('off on this phone stays off when the app opens again', (tester) async {
      await openTheSettings(tester, sounds: MemoryStorage('off'));
      expect(tester.widget<SwitchListTile>(find.byKey(const Key('sounds'))).value, isFalse);
    });
  });

  testWidgets('the accounts that open this one are listed', (tester) async {
    await openTheSettings(tester);
    expect(find.text('Comptes liés'), findsOneWidget);
    expect(find.text('E-mail : parent@example.com'), findsOneWidget);
    expect(find.text('Compte Google lié'), findsNothing);
  });

  group('reset', () {
    testWidgets('names the children, asks for EFFACER, then erases them all', (tester) async {
      final (:children, family: _, :account, auth: _) = await openTheSettings(tester);
      await tapKey(tester, const Key('open-reset'));
      expect(
        find.text(
          'Tous les enfants de ta famille (Léa et Léo) seront effacés, avec leurs points et '
          'leurs accessoires.',
        ),
        findsOneWidget,
      );
      expect(find.text("L'autre parent les perdra aussi."), findsNothing);
      expect(find.text('Ton compte et ta famille restent.'), findsOneWidget);

      // A slip of the finger erases nothing.
      await tap(tester, 'Tout effacer');
      expect(find.text("Rien n'a changé : écris d'abord EFFACER."), findsOneWidget);
      await confirm(tester, 'effacé', 'Tout effacer');
      expect(account.resets, 0);

      // Not erased: says why, and nothing changes.
      account.next = DataFailure.network;
      await confirm(tester, 'effacer', 'Tout effacer');
      expect(account.resets, 0);
      expect(find.textContaining('connexion'), findsOneWidget);

      await confirm(tester, 'effacer', 'Tout effacer');
      expect(account.resets, 1);
      expect(children.children, isEmpty);
      expect(find.text("C'est fait : tout est remis à zéro."), findsOneWidget);
      await tap(tester, "Retour à l'accueil");
      expect(find.text('Léa'), findsNothing);
      expect(find.text('Léo'), findsNothing);
    });

    testWidgets('warns that the other parent loses them too', (tester) async {
      await openTheSettings(tester, parents: 2);
      await tapKey(tester, const Key('open-reset'));
      expect(find.text("L'autre parent les perdra aussi."), findsOneWidget);
    });

    testWidgets('with no child, nothing to erase', (tester) async {
      await openTheSettings(tester, kids: []);
      await tapKey(tester, const Key('open-reset'));
      expect(find.text("Il n'y a aucun enfant dans ta famille : rien à effacer."), findsOneWidget);
      expect(find.byKey(const Key('confirm-word')), findsNothing);
    });

    testWidgets('reads the children again first, and says when it cannot', (tester) async {
      final (:children, :family, account: _, auth: _) = await openTheSettings(tester);
      // A child added on the other phone since the home screen was read.
      children.children.add(
        Child(id: 'child-3', firstName: 'Lou', species: species[0], palette: palettes[2]),
      );
      children.nextRead = DataFailure.network;
      await tapKey(tester, const Key('open-reset'));
      expect(find.text("Les enfants de ta famille n'ont pas pu être lus."), findsOneWidget);
      expect(find.byKey(const Key('confirm-word')), findsNothing);
      await tap(tester, 'Réessayer');
      expect(find.textContaining('(Léa, Léo et Lou)'), findsOneWidget);

      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      family.nextRead = FamilyFailure.network;
      await tapKey(tester, const Key('open-reset'));
      expect(find.text('Pas de connexion. Vérifie le réseau et réessaie.'), findsOneWidget);
    });
  });

  group('delete', () {
    testWidgets('alone: everything goes, after SUPPRIMER, and the sign-in screen says so', (
      tester,
    ) async {
      final (children: _, family: _, :account, auth: _) = await openTheSettings(tester);
      await tapKey(tester, const Key('open-delete'));
      expect(
        find.text(
          'Ton compte et ton adresse e-mail seront supprimés, avec ta famille, tous les enfants '
          'et leurs points.',
        ),
        findsOneWidget,
      );
      expect(
        find.text("C'est immédiat et définitif : on ne peut pas revenir en arrière."),
        findsOneWidget,
      );
      await confirm(tester, 'EFFACER', 'Supprimer mon compte');
      expect(find.text("Rien n'a changé : écris d'abord SUPPRIMER."), findsOneWidget);
      expect(account.deletions, 0);

      account.next = DataFailure.unknown;
      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(account.deletions, 0);
      expect(find.text('Supprimer mon compte'), findsWidgets);

      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(account.deletions, 1);
      expect(find.byKey(const Key('account-deleted')), findsOneWidget);
      expect(find.text('Ton compte est supprimé.'), findsOneWidget);
      expect(find.text('Réglages'), findsNothing);
      expect(account.revocations, 0);
      expect(find.text(appleLeftText), findsNothing);
    });

    const withApple = SignedIn('parent@example.com', apple: true);

    testWidgets('linked to Apple: Éclo is withdrawn from there first, once', (tester) async {
      final (children: _, family: _, :account, auth: _) = await openTheSettings(
        tester,
        signedIn: FakeAuthRepository(appleAvailable: true, initial: withApple),
      );
      await tapKey(tester, const Key('open-delete'));
      expect(find.textContaining('Apple te demandera de confirmer'), findsOneWidget);
      await confirm(tester, 'non', 'Supprimer mon compte');
      expect(account.revocations, 0);

      // Apple's sheet closed, or no network: nothing is erased.
      account.nextRevoke = RevokeFailure.canceled;
      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(
        find.text("Rien n'a changé : confirme avec Apple pour supprimer ton compte."),
        findsOneWidget,
      );
      account.nextRevoke = RevokeFailure.network;
      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(find.textContaining('connexion'), findsOneWidget);
      expect(account.deletions, 0);

      // Withdrawn, then the deletion fails: Apple is not asked again.
      account.next = DataFailure.network;
      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(account.revocations, 3);
      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(account.revocations, 3);
      expect(account.deletions, 1);
      expect(find.text('Ton compte est supprimé.'), findsOneWidget);
      expect(find.text(appleLeftText), findsNothing);
    });

    testWidgets('when Apple refuses, the account goes all the same, and the parent is told', (
      tester,
    ) async {
      final (children: _, family: _, :account, auth: _) = await openTheSettings(
        tester,
        signedIn: FakeAuthRepository(appleAvailable: true, initial: withApple),
      );
      await tapKey(tester, const Key('open-delete'));
      account.nextRevoke = RevokeFailure.refused;
      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(account.deletions, 1);
      expect(find.text(appleLeftText), findsOneWidget);
    });

    testWidgets('linked to Apple, deleted from an Android phone: the same', (tester) async {
      final (children: _, family: _, :account, auth: _) = await openTheSettings(
        tester,
        signedIn: FakeAuthRepository(initial: withApple),
      );
      await tapKey(tester, const Key('open-delete'));
      expect(find.textContaining('Apple te demandera'), findsNothing);
      await confirm(tester, 'supprimer', 'Supprimer mon compte');
      expect(account.revocations, 0);
      expect(account.deletions, 1);
      expect(find.text(appleLeftText), findsOneWidget);
    });

    testWidgets('with another parent: the children stay theirs, or reset first', (tester) async {
      final (children: _, family: _, :account, auth: _) = await openTheSettings(tester, parents: 2);
      await tapKey(tester, const Key('open-delete'));
      expect(find.text('Ton compte et ton adresse e-mail seront supprimés.'), findsOneWidget);
      expect(find.textContaining("restent à l'autre parent"), findsOneWidget);
      await tap(tester, 'Remettre à zéro');
      expect(find.text("L'autre parent les perdra aussi."), findsOneWidget);
      expect(account.deletions, 0);
    });
  });
}
