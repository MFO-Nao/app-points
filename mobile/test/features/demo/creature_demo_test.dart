import 'package:eclo/components/creature/creature.dart';
import 'package:eclo/config/game.dart';
import 'package:eclo/data/auth_repository.dart';
import 'package:eclo/features/demo/creature_demo_screen.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../../support/app.dart';
import '../../support/fake_auth.dart';

void main() {
  testWidgets('the settings open every creature, eggs told by their kind only', (tester) async {
    await openApp(tester, auth: FakeAuthRepository(initial: const SignedIn('parent@example.com')));
    await openSettings(tester);
    await tap(tester, 'Voir toutes les créatures');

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
    await tap(tester, 'Voir toutes les créatures');
    expect(find.text('Les créatures'), findsOneWidget);
    expect(find.text("Bientôt l'éclosion"), findsOneWidget);
  });
}
