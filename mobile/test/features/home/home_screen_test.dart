import 'package:eclo/app.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets('the app opens on Éclo, with what it is for', (tester) async {
    await tester.pumpWidget(const EcloApp());

    expect(find.text('Éclo'), findsOneWidget);
    expect(find.text('Fais grandir ta créature grâce à tes bons comportements.'), findsOneWidget);
    // The title is a heading for screen readers; the egg is only a picture.
    expect(find.bySemanticsLabel('Éclo'), findsOneWidget);
    final title = tester.getSemantics(find.text('Éclo'));
    expect(title.flagsCollection.isHeader, isTrue);
  });

  testWidgets('the screen has the cream background of the web app', (tester) async {
    await tester.pumpWidget(const EcloApp());
    final scaffold = tester.widget<Scaffold>(find.byType(Scaffold));
    final theme = Theme.of(tester.element(find.byWidget(scaffold)));
    expect(theme.scaffoldBackgroundColor, const Color(0xFFFFF8F0));
  });
}
