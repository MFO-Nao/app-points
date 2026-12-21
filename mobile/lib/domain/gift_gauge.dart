import '../config/game.dart';
import 'progress.dart';

// Gifts on the gauge (ADR 0029): the accessories still to earn during the stage reached, shown as
// wrapped parcels so the child sees the next one coming. The mirror of src/domain/giftGauge.ts.

/// Where a gift stands: already earned, the next one to earn, or one coming after it.
enum GiftState { earned, next, coming }

/// A parcel: its threshold, where it stands along the gauge (0 its start, 1 its end), its state.
typedef GaugeGift = ({int threshold, double at, GiftState state});

class GiftGauge {
  const GiftGauge(this.ratio, this.gifts, this.pointsToGift);

  /// How full the gauge is, from 0 to 1.
  final double ratio;

  /// The parcels of the stage reached, by increasing threshold. Empty for the egg.
  final List<GaugeGift> gifts;

  /// Points still needed for the next gift of the stage, or null when none is left.
  final int? pointsToGift;
}

/// The gauge of the stage reached with [total], and the gifts on it. It runs from the stage's
/// threshold to the next stage's; at the final stage, to its last gift, so that it does not stay
/// full while gifts are left. The egg has no gift: its gauge leads to hatching.
GiftGauge giftGauge(
  int total, [
  List<Stage> stageList = stages,
  List<Accessory> accessoryList = accessories,
]) {
  final progress = progressFor(total, stageList);
  final stage = progress.stage, next = progress.next;
  if (identical(stage, stageList.first)) return GiftGauge(progress.ratio, const [], null);

  final start = stage.threshold;
  final thresholds = [
    for (final accessory in accessoryList)
      if (accessory.threshold > start && (next == null || accessory.threshold <= next.threshold))
        accessory.threshold,
  ]..sort();
  final end = next?.threshold ?? thresholds.lastOrNull ?? start;
  double along(int points) => end == start ? 1 : (points - start) / (end - start);
  final coming = thresholds.where((threshold) => threshold > total).firstOrNull;
  final ratio = along(total);
  return GiftGauge(ratio > 1 ? 1 : ratio, [
    for (final threshold in thresholds)
      (
        threshold: threshold,
        at: along(threshold),
        state: threshold <= total
            ? GiftState.earned
            : threshold == coming
            ? GiftState.next
            : GiftState.coming,
      ),
  ], coming == null ? null : coming - total);
}
