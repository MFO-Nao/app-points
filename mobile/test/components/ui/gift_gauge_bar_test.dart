import 'package:eclo/components/creature/drawing.dart' show CreatureColors;
import 'package:eclo/components/ui/gift_gauge_bar.dart';
import 'package:eclo/config/game.dart';
import 'package:eclo/domain/gift_gauge.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  test('the parcel rests most of the time, then shakes and comes back', () {
    expect(wiggle(0), (0.0, 0.0));
    expect(wiggle(0.7), (0.0, 0.0));
    expect(wiggle(0.76), (2.0, -10.0));
    expect(wiggle(0.82).$2, closeTo(9, 1e-9));
    expect(wiggle(1), (0.0, 0.0));
    final (lift, turn) = wiggle(0.73);
    expect(lift, inExclusiveRange(0, 2));
    expect(turn, inExclusiveRange(-10, 0));
  });

  Future<void> pumpGauge(WidgetTester tester, {required bool reduced}) async {
    final gifts = <GaugeGift>[
      (threshold: 10, at: 0.2, state: GiftState.earned),
      (threshold: 20, at: 0.5, state: GiftState.next),
      (threshold: 30, at: 1, state: GiftState.coming),
    ];
    await tester.pumpWidget(
      MediaQuery(
        data: MediaQueryData(disableAnimations: reduced),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: Center(
            child: SizedBox(
              width: 300,
              child: GiftGaugeBar(
                ratio: 0.4,
                colors: CreatureColors(palettes.first),
                gifts: gifts,
                label: 'Progression',
                value: 'Encore 2 points avant un cadeau',
              ),
            ),
          ),
        ),
      ),
    );
  }

  testWidgets('lays the gifts on the gauge and only the next one moves', (tester) async {
    final handle = tester.ensureSemantics();
    await pumpGauge(tester, reduced: false);
    expect(find.byType(ParcelIcon), findsNWidgets(3));
    // The last gift stays inside the gauge.
    expect(
      tester.getTopRight(find.byType(ParcelIcon).last).dx,
      tester.getTopRight(find.byType(GiftGaugeBar)).dx,
    );
    expect(tester.hasRunningAnimations, isTrue);
    expect(
      tester.getSemantics(find.byType(GiftGaugeBar)),
      matchesSemantics(label: 'Progression', value: 'Encore 2 points avant un cadeau'),
    );
    handle.dispose();
  });

  testWidgets('with « Réduire les animations », nothing moves', (tester) async {
    await pumpGauge(tester, reduced: true);
    expect(tester.hasRunningAnimations, isFalse);
  });
}
