import 'package:eclo/config/game.dart';
import 'package:eclo/domain/gift_gauge.dart';
import 'package:flutter_test/flutter_test.dart';

const stageList = [
  Stage('egg', 'Œuf', 0),
  Stage('baby', 'Bébé', 10),
  Stage('small', 'Petit', 50),
  Stage('adult', 'Adulte', 100),
];
Accessory gift(int threshold) => Accessory('a$threshold', 'A', threshold, 'head');
final gifts = [gift(5), gift(40), gift(20), gift(50), gift(130), gift(160)];

List<(int, double, GiftState)> parcels(GiftGauge gauge) => [
  for (final g in gauge.gifts) (g.threshold, g.at, g.state),
];

void main() {
  test("puts no gift on the egg's gauge, which leads to hatching", () {
    final gauge = giftGauge(4, stageList, gifts);
    expect(gauge.ratio, 0.4);
    expect(gauge.gifts, isEmpty);
    expect(gauge.pointsToGift, isNull);
  });

  test('puts the gifts of the stage at their place, the earned, the next and those coming', () {
    final gauge = giftGauge(20, stageList, gifts);
    expect(gauge.ratio, 0.25);
    expect(parcels(gauge), [
      (20, 0.25, GiftState.earned),
      (40, 0.75, GiftState.next),
      (50, 1.0, GiftState.coming),
    ]);
    expect(gauge.pointsToGift, 20);
  });

  test('has no gift on a stage without accessory, and none left once all are earned', () {
    expect(giftGauge(50, stageList, gifts).gifts, isEmpty);
    final one = giftGauge(60, stageList, [gift(55)]);
    expect(one.pointsToGift, isNull);
    expect(parcels(one), [(55, 0.1, GiftState.earned)]);
  });

  test('leads the final stage to its last gift, then is full', () {
    final gauge = giftGauge(115, stageList, gifts);
    expect(gauge.ratio, 0.25);
    expect(parcels(gauge), [(130, 0.5, GiftState.next), (160, 1.0, GiftState.coming)]);
    expect(gauge.pointsToGift, 15);
    final full = giftGauge(500, stageList, gifts);
    expect(full.ratio, 1);
    expect(full.pointsToGift, isNull);
    expect(full.gifts.map((g) => g.state), [GiftState.earned, GiftState.earned]);
  });

  test('is full at the final stage when it has no gift at all', () {
    final gauge = giftGauge(100, stageList, []);
    expect(gauge.ratio, 1);
    expect(gauge.gifts, isEmpty);
  });

  test('shows every accessory of the game once, at the stage where it is earned', () {
    final seen = [
      for (final stage in stages.skip(1))
        for (final g in giftGauge(stage.threshold).gifts) g.threshold,
    ]..sort();
    expect(
      seen,
      [
        for (final a in accessories)
          if (a.threshold > stages[1].threshold) a.threshold,
      ]..sort(),
    );
  });

  test('rejects a negative total', () {
    expect(() => giftGauge(-1, stageList, gifts), throwsRangeError);
  });
}
