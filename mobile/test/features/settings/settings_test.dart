import 'dart:async';

import 'package:eclo/config/links.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';

void main() {
  testWidgets('the settings show the family code and who is signed in', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')));
    await openSettings(tester);
    expect(find.text('Réglages'), findsOneWidget);
    expect(find.text('ABC234'), findsOneWidget);
    expect(find.text('Connecté avec parent@example.com'), findsOneWidget);
    // The settings button is a 48-point target.
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(tester.getSize(find.byTooltip('Réglages')).height, greaterThanOrEqualTo(44));
  });

  testWidgets('the privacy policy opens before signing in', (tester) async {
    await openApp(tester);
    await tap(tester, 'Politique de confidentialité');
    expect(openedPages, [privacyPolicyUrl]);
  });

  testWidgets('the settings lead to the privacy policy', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')));
    await openSettings(tester);
    await tap(tester, 'Politique de confidentialité');
    expect(openedPages.single.path, '/confidentialite');
  });

  testWidgets('without a browser, the address of the privacy policy is shown', (tester) async {
    browser = false;
    addTearDown(() => browser = true);
    await openApp(tester);
    await tap(tester, 'Politique de confidentialité');
    expect(find.text('Ouvre cette page : app-points.vercel.app/confidentialite'), findsOneWidget);
  });

  testWidgets('a parent signed in by e-mail links their Google account', (tester) async {
    final (:auth, family: _) = await openApp(
      tester,
      auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')),
    );
    await openSettings(tester);
    expect(
      find.text('Lie ton compte Google pour te connecter avec lui la prochaine fois.'),
      findsOneWidget,
    );

    auth.next = AuthFailure.alreadyLinked;
    await tap(tester, 'Lier mon compte Google');
    expect(find.text('Ce compte ouvre déjà un autre compte Éclo.'), findsOneWidget);

    auth.next = AuthFailure.canceled;
    await tap(tester, 'Lier mon compte Google');
    expect(find.textContaining('Ce compte ouvre'), findsNothing);

    auth.hold = Completer<void>();
    await tester.tap(button('Lier mon compte Google'));
    await tester.pump();
    expect(tester.widget<ButtonStyleButton>(button('Liaison…')).onPressed, isNull);
    auth.hold!.complete();
    auth.hold = null;
    await tester.pumpAndSettle();
    expect(find.text('Compte Google lié'), findsOneWidget);
    expect(button('Lier mon compte Google'), findsNothing);
  });

  testWidgets('on an iPhone, a parent links their Apple account, and Google stays to link', (
    tester,
  ) async {
    final (:auth, family: _) = await openApp(
      tester,
      auth: FakeAuthRepository(appleAvailable: true, initial: const SignedIn('parent@example.com')),
    );
    await openSettings(tester);
    auth.hold = Completer<void>();
    await tester.ensureVisible(button('Lier mon compte Apple'));
    await tester.tap(button('Lier mon compte Apple'));
    await tester.pump();
    expect(tester.widget<ButtonStyleButton>(button('Liaison…')).onPressed, isNull);
    expect(tester.widget<ButtonStyleButton>(button('Lier mon compte Google')).onPressed, isNull);
    auth.hold!.complete();
    auth.hold = null;
    await tester.pumpAndSettle();
    expect(find.text('Compte Apple lié'), findsOneWidget);
    expect(button('Lier mon compte Apple'), findsNothing);
    await tap(tester, 'Lier mon compte Google');
    expect(find.text('Compte Apple lié'), findsOneWidget);
    expect(find.text('Compte Google lié'), findsOneWidget);
  });

  testWidgets('without Google on this phone, nothing to link', (tester) async {
    await openApp(
      tester,
      auth: FakeAuthRepository(
        googleAvailable: false,
        initial: const SignedIn('parent@example.com'),
      ),
    );
    await openSettings(tester);
    expect(button('Lier mon compte Google'), findsNothing);
  });

  testWidgets('an account Google already opens says so', (tester) async {
    await openApp(
      tester,
      auth: FakeAuthRepository(initial: const SignedIn('parent@gmail.test', google: true)),
    );
    await openSettings(tester);
    expect(find.text('Compte Google lié'), findsOneWidget);
  });

  testWidgets('« Se déconnecter » in the settings goes back to the sign-in screen', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')));
    await openSettings(tester);
    await tap(tester, 'Se déconnecter');
    expect(button('Recevoir un code par e-mail'), findsOneWidget);
    expect(find.text('Réglages'), findsNothing);
  });
}
