import 'package:eclo/components/creature/creature.dart';
import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/features/demo/creature_demo_screen.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';

/// Opens the page of every creature. Its creatures breathe forever: no waiting for the screen to
/// settle once it shows.
Future<void> openDemo(WidgetTester tester) async {
  await tester.ensureVisible(button('Voir toutes les créatures'));
  await tester.pumpAndSettle();
  await tester.tap(button('Voir toutes les créatures'));
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 500));
}

void main() {
  testWidgets('the settings open every creature, eggs told by their kind only', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')));
    await openSettings(tester);
    await openDemo(tester);

    expect(find.text('Les créatures'), findsOneWidget);
    for (final kind in species) {
      final title = find.text('${kind.eggLabel} → ${kind.label.toLowerCase()}');
      await tester.scrollUntilVisible(
        title,
        300,
        scrollable: find
            .descendant(of: find.byType(CreatureDemoScreen), matching: find.byType(Scrollable))
            .first,
      );
      expect(title, findsOneWidget);
    }
    expect(find.byType(Creature, skipOffstage: false), findsWidgets);
  });

  testWidgets('a build without a server still shows the creatures', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignInUnavailable()));
    await openDemo(tester);
    expect(find.text('Les créatures'), findsOneWidget);
    expect(find.text("Bientôt l'éclosion"), findsOneWidget);
  });

  testWidgets('each creature on the page reacts to a touch', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignInUnavailable()));
    await openDemo(tester);
    final touched = find.byType(Creature).at(2);
    expect(tester.widget<Creature>(touched).interactive, isTrue);
    await tester.tap(touched);
    await tester.pump(const Duration(milliseconds: 300));
    expect(tester.takeException(), isNull);
  });
}
