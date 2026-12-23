import 'dart:async';

import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/data/family_repository.dart';
import 'package:eclo/features/family/family_messages.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';
import '../../support/fake_family.dart';

FakeAuthRepository signedIn() => FakeAuthRepository(initial: const SignedIn('parent@example.com'));

Future<void> askToJoin(WidgetTester tester, String code) async {
  await tap(tester, "J'ai un code");
  await tester.enterText(find.byType(TextField), code);
  await tap(tester, 'Rejoindre la famille');
}

void main() {
  testWidgets('a parent without a family creates one and sees its code', (tester) async {
    await openApp(tester, auth: signedIn(), family: FakeFamilyRepository());
    expect(find.text('Les deux parents partagent la même famille et les mêmes enfants.'), findsOne);

    await tap(tester, 'Créer notre famille');
    expect(find.text('Ta famille est créée'), findsOneWidget);
    expect(find.text('ABC234'), findsOneWidget);
    expect(tester.getSemantics(find.text('ABC234')).label, 'Code de la famille : A B C 2 3 4');

    await tap(tester, 'Continuer');
    expect(find.text('Éclo'), findsOneWidget);
    expect(find.text('Ajoute ton premier enfant : il choisira la couleur de son œuf.'), findsOne);
  });

  testWidgets('a family created by a touch whose answer was lost is shown, not refused', (
    tester,
  ) async {
    final (auth: _, :family) = await openApp(
      tester,
      auth: signedIn(),
      family: FakeFamilyRepository(),
    );
    // The server created it, but the app never heard back.
    family
      ..family = aFamily
      ..next = FamilyFailure.alreadyInFamily;
    await tap(tester, 'Créer notre famille');
    expect(find.text('Ta famille est créée'), findsOneWidget);
    expect(find.text('ABC234'), findsOneWidget);
    expect(find.text("Tu fais déjà partie d'une famille."), findsNothing);
  });

  testWidgets('when that family cannot be read back, the screen says why', (tester) async {
    final (auth: _, :family) = await openApp(
      tester,
      auth: signedIn(),
      family: FakeFamilyRepository(),
    );
    family.next = FamilyFailure.alreadyInFamily;
    family.nextRead = FamilyFailure.network;
    await tap(tester, 'Créer notre famille');
    expect(find.text('Pas de connexion. Vérifie le réseau et réessaie.'), findsOneWidget);

    // Already in a family, yet none to read: an unknown failure.
    family.next = FamilyFailure.alreadyInFamily;
    await tap(tester, 'Créer notre famille');
    expect(find.text('Un problème est survenu. Réessaie dans un instant.'), findsOneWidget);
  });

  testWidgets("a parent joins the other parent's family with its code", (tester) async {
    await openApp(tester, auth: signedIn(), family: FakeFamilyRepository());
    await askToJoin(tester, ' xyz-789 ');
    expect(find.text('Éclo'), findsOneWidget);
    await openSettings(tester);
    expect(find.text('XYZ789'), findsOneWidget);
  });

  testWidgets('a wrong code, a full family or too many tries are explained', (tester) async {
    final (auth: _, :family) = await openApp(
      tester,
      auth: signedIn(),
      family: FakeFamilyRepository(),
    );
    await askToJoin(tester, 'AB1');
    expect(find.text(familyMessage(FamilyFailure.invalidCode)), findsOneWidget);
    expect(find.text('Le code fait 6 caractères, lettres et chiffres.'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'ABC999');
    await tap(tester, 'Rejoindre la famille');
    expect(
      find.text("Aucune famille avec ce code. Vérifie-le avec l'autre parent."),
      findsOneWidget,
    );

    for (final (failure, message) in [
      (FamilyFailure.full, 'Cette famille a déjà deux parents.'),
      (FamilyFailure.alreadyInFamily, "Tu fais déjà partie d'une famille."),
      (FamilyFailure.unknown, 'Un problème est survenu. Réessaie dans un instant.'),
      (FamilyFailure.tooManyAttempts, "Trop d'essais. Réessaie dans une heure."),
    ]) {
      family.next = failure;
      await tap(tester, 'Rejoindre la famille');
      expect(find.text(message), findsOneWidget);
    }

    await tap(tester, 'Retour');
    expect(button('Créer notre famille'), findsOneWidget);
    expect(find.text("Trop d'essais. Réessaie dans une heure."), findsNothing);
  });

  testWidgets('the buttons wait while the family is being created', (tester) async {
    final (auth: _, :family) = await openApp(
      tester,
      auth: signedIn(),
      family: FakeFamilyRepository(),
    );
    family.hold = Completer<void>();
    await tester.tap(button('Créer notre famille'));
    await tester.pump();
    expect(tester.widget<ButtonStyleButton>(button('Création…')).onPressed, isNull);
    expect(tester.widget<ButtonStyleButton>(button("J'ai un code")).onPressed, isNull);
    family.hold!.complete();
    family.hold = null;
    await tester.pumpAndSettle();
    expect(find.text('Ta famille est créée'), findsOneWidget);
  });

  testWidgets("the phone's back gesture leaves the code form first", (tester) async {
    await openApp(tester, auth: signedIn(), family: FakeFamilyRepository());
    await tap(tester, "J'ai un code");
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(button('Créer notre famille'), findsOneWidget);
  });

  testWidgets('a family that cannot be read says why, and « Réessayer » reads it again', (
    tester,
  ) async {
    final family = FakeFamilyRepository(family: aFamily)..next = FamilyFailure.network;
    await openApp(tester, auth: signedIn(), family: family);
    expect(find.text('Pas de connexion. Vérifie le réseau et réessaie.'), findsOneWidget);
    await tap(tester, 'Réessayer');
    expect(family.loads, 2);
    expect(find.text('Éclo'), findsOneWidget);
  });

  testWidgets('the family code is copied in one touch', (tester) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
      call,
    ) async {
      if (call.method == 'Clipboard.setData') {
        copied = (call.arguments as Map<Object?, Object?>)['text'] as String?;
      }
      return null;
    });
    await openApp(tester, auth: signedIn());
    await openSettings(tester);
    await tap(tester, 'Copier le code');
    expect(copied, 'ABC234');
    expect(button('Code copié'), findsOneWidget);
    await tester.pump(const Duration(seconds: 2));
    expect(button('Copier le code'), findsOneWidget);
  });

  testWidgets('the family code is shared through the phone, from its button', (tester) async {
    final shared = <(String, Rect)>[];
    await openApp(
      tester,
      auth: signedIn(),
      share: (text, origin) async => shared.add((text, origin)),
    );
    await openSettings(tester);
    await tap(tester, 'Partager le code');
    expect(shared.single.$1, 'Rejoins notre famille sur Éclo avec le code ABC234.');
    expect(shared.single.$2, tester.getRect(button('Partager le code')));
  });

  testWidgets('a phone without a share sheet keeps the code to copy', (tester) async {
    await openApp(
      tester,
      auth: signedIn(),
      share: (_, _) async => throw PlatformException(code: 'unavailable'),
    );
    await openSettings(tester);
    await tap(tester, 'Partager le code');
    expect(tester.takeException(), isNull);
    expect(button('Copier le code'), findsOneWidget);
  });

  testWidgets('a session lost while the settings are open goes back to the sign-in screen', (
    tester,
  ) async {
    final (:auth, family: _) = await openApp(tester, auth: signedIn());
    await openSettings(tester);
    // Signed out from elsewhere: the account was deleted from the other phone.
    await auth.signOut();
    await tester.pumpAndSettle();
    expect(button('Recevoir un code par e-mail'), findsOneWidget);
    expect(find.text('Réglages'), findsNothing);
    expect(find.text('ABC234'), findsNothing);
  });

  testWidgets('another parent signing in on this phone reads their own family', (tester) async {
    final (:auth, :family) = await openApp(tester, auth: signedIn());
    expect(family.loads, 1);
    await openSettings(tester);
    await tap(tester, 'Se déconnecter');
    await tap(tester, 'Se connecter avec Google');
    expect(family.loads, 2);
    expect(auth.googleAvailable, isTrue);
  });
}
