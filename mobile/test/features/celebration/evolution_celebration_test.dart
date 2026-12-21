import 'package:eclo/config/game.dart';
import 'package:eclo/features/celebration/evolution_celebration.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

Future<List<int>> celebrate(WidgetTester tester, Stage stage) async {
  final closed = <int>[];
  await tester.pumpWidget(
    MaterialApp(
      home: Material(
        child: EvolutionCelebration(
          stage: stage,
          species: species.first,
          palette: palettes.first,
          onClose: () => closed.add(1),
        ),
      ),
    ),
  );
  return closed;
}

void main() {
  testWidgets('the species stays a surprise until the egg has hatched', (tester) async {
    final semantics = tester.ensureSemantics();
    await celebrate(tester, stages[1]);
    expect(find.text('Ton œuf a éclos !'), findsOneWidget);
    expect(find.bySemanticsLabel(species.first.reveal), findsNothing);
    expect(find.bySemanticsLabel(RegExp(species.first.label, caseSensitive: false)), findsNothing);
    await tester.pump(hatchDuration ~/ 2);
    expect(find.bySemanticsLabel(species.first.reveal), findsNothing);
    await tester.pump(hatchDuration);
    expect(find.bySemanticsLabel(species.first.reveal), findsOneWidget);
    expect(find.bySemanticsLabel(stages[1].label), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('a creature that grows shows its new stage, and any tap closes', (tester) async {
    final closed = await celebrate(tester, stages[3]);
    expect(find.text('Ta créature a grandi !'), findsOneWidget);
    await tester.pump(growDuration);
    expect(find.text(stages[3].label), findsOneWidget);
    expect(find.text(species.first.reveal), findsNothing);
    await tester.tapAt(const Offset(10, 10));
    expect(closed, [1]);
  });
}
