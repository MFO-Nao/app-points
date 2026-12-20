import 'dart:async';

import 'package:eclo/app.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/features/auth/auth_messages.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/fake_auth.dart';

Future<FakeAuthRepository> openApp(WidgetTester tester, {FakeAuthRepository? auth}) async {
  final fake = auth ?? FakeAuthRepository();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [authRepositoryProvider.overrideWithValue(fake)],
      child: const EcloApp(),
    ),
  );
  await tester.pumpAndSettle();
  return fake;
}

Finder button(String label) => find.ancestor(
  of: find.text(label),
  matching: find.byWidgetPredicate((widget) => widget is ButtonStyleButton),
);

Future<void> tap(WidgetTester tester, String label) async {
  await tester.ensureVisible(button(label));
  await tester.tap(button(label));
  await tester.pumpAndSettle();
}

Future<void> askCode(WidgetTester tester, [String email = ' Parent@Example.com ']) async {
  await tap(tester, 'Recevoir un code par e-mail');
  await tester.enterText(find.byType(TextField), email);
  await tap(tester, 'Recevoir un code');
}

void main() {
  testWidgets('the sign-in screen offers Google and a code by e-mail', (tester) async {
    await openApp(tester);
    expect(find.text('Éclo'), findsOneWidget);
    expect(tester.getSemantics(find.text('Éclo')).flagsCollection.isHeader, isTrue);
    expect(button('Se connecter avec Google'), findsOneWidget);
    expect(button('Recevoir un code par e-mail'), findsOneWidget);
    // Every button is at least 44 points high.
    for (final label in ['Se connecter avec Google', 'Recevoir un code par e-mail']) {
      expect(tester.getSize(button(label)).height, greaterThanOrEqualTo(44));
    }
  });

  testWidgets('without Google on this phone, only the code by e-mail is offered', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(googleAvailable: false));
    expect(button('Se connecter avec Google'), findsNothing);
    expect(button('Recevoir un code par e-mail'), findsOneWidget);
  });

  testWidgets('a parent signs in with the code received by e-mail', (tester) async {
    final auth = await openApp(tester);
    await askCode(tester);
    expect(auth.sent, [' Parent@Example.com ']);
    expect(find.text('Un code à 6 chiffres a été envoyé à Parent@Example.com.'), findsOneWidget);

    await tester.enterText(find.byType(TextField), '123 456');
    await tap(tester, 'Se connecter');
    expect(find.text('Connecté avec parent@example.com'), findsOneWidget);
  });

  testWidgets('a wrong address or a wrong code says so, and lets the parent try again', (
    tester,
  ) async {
    final auth = await openApp(tester);
    auth.next = AuthFailure.invalidEmail;
    await askCode(tester, 'parent');
    expect(find.text('Cette adresse e-mail ne semble pas valide.'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'parent@example.com');
    await tap(tester, 'Recevoir un code');
    await tester.enterText(find.byType(TextField), '654321');
    await tap(tester, 'Se connecter');
    expect(
      find.text('Ce code est faux ou a expiré. Vérifie-le ou demande un nouveau code.'),
      findsOneWidget,
    );

    // A new code, then the right one.
    await tap(tester, 'Renvoyer le code');
    expect(auth.sent, hasLength(2));
    expect(find.textContaining('Ce code est faux'), findsNothing);
    await tester.enterText(find.byType(TextField), '123456');
    await tap(tester, 'Se connecter');
    expect(find.text('Connecté avec parent@example.com'), findsOneWidget);
  });

  testWidgets('too many requests, or no network, are explained', (tester) async {
    final auth = await openApp(tester);
    auth.next = AuthFailure.rateLimited;
    await askCode(tester);
    expect(
      find.text("Trop de demandes d'affilée. Attends quelques minutes avant de réessayer."),
      findsOneWidget,
    );
    auth.next = AuthFailure.network;
    await tap(tester, 'Recevoir un code');
    expect(find.text('Pas de connexion. Vérifie le réseau et réessaie.'), findsOneWidget);
    auth.next = AuthFailure.unknown;
    await tap(tester, 'Recevoir un code');
    expect(find.text('Un problème est survenu. Réessaie dans un instant.'), findsOneWidget);
  });

  testWidgets('the buttons wait while a request is on its way', (tester) async {
    final auth = await openApp(tester);
    auth.hold = Completer<void>();
    await tap(tester, 'Recevoir un code par e-mail');
    await tester.enterText(find.byType(TextField), 'parent@example.com');
    await tester.tap(button('Recevoir un code'));
    await tester.pump();
    final sending = tester.widget<ButtonStyleButton>(button('Envoi…'));
    expect(sending.onPressed, isNull);
    auth.hold!.complete();
    auth.hold = null;
    await tester.pumpAndSettle();
    expect(button('Se connecter'), findsOneWidget);
  });

  testWidgets("« Changer d'e-mail » and the phone's back gesture step back", (tester) async {
    await openApp(tester);
    await askCode(tester);
    await tap(tester, "Changer d'e-mail");
    expect(button('Recevoir un code'), findsOneWidget);

    await tap(tester, 'Recevoir un code');
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(button('Recevoir un code'), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(button('Recevoir un code par e-mail'), findsOneWidget);

    await tap(tester, 'Recevoir un code par e-mail');
    await tap(tester, 'Retour');
    expect(button('Se connecter avec Google'), findsOneWidget);
  });

  testWidgets('a parent signs in with Google; closing the Google window says nothing', (
    tester,
  ) async {
    final auth = await openApp(tester);
    auth.next = AuthFailure.canceled;
    await tap(tester, 'Se connecter avec Google');
    expect(button('Se connecter avec Google'), findsOneWidget);
    for (final failure in AuthFailure.values.where((f) => f != AuthFailure.canceled)) {
      expect(find.text(authMessage(failure)!), findsNothing);
    }

    await tap(tester, 'Se connecter avec Google');
    expect(find.text('Connecté avec parent@gmail.test'), findsOneWidget);
  });

  testWidgets('« Se déconnecter » goes back to the sign-in screen', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')));
    expect(find.text('Connecté avec parent@example.com'), findsOneWidget);
    await tap(tester, 'Se déconnecter');
    expect(button('Recevoir un code par e-mail'), findsOneWidget);
  });

  testWidgets('a build without a server says sign-in is impossible', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignInUnavailable()));
    expect(find.textContaining('la connexion est impossible'), findsOneWidget);
  });
}
