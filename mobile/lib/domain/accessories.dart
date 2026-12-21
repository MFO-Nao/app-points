import '../config/game.dart';

// Which accessories a total of points unlocks, and which ones a rise of the total just unlocked:
// the mirror of src/domain/accessories.ts. Nothing is stored: unlocks are derived from the total
// (ADR 0012).

void _checkPoints(int value, String what) {
  if (value < 0) throw RangeError('$what must be a whole number of points, 0 or more: $value');
}

/// The accessories unlocked with [total], in the order of [accessoryList].
List<Accessory> unlockedAccessories(int total, [List<Accessory> accessoryList = accessories]) {
  _checkPoints(total, 'Total');
  return [
    for (final accessory in accessoryList)
      if (total >= accessory.threshold) accessory,
  ];
}

/// The accessories newly unlocked when the total goes from [before] to [after], by increasing
/// threshold. Empty if the total did not rise.
List<Accessory> accessoriesCrossed(
  int before,
  int after, [
  List<Accessory> accessoryList = accessories,
]) {
  _checkPoints(before, 'Total before');
  _checkPoints(after, 'Total after');
  return [
    for (final accessory in accessoryList)
      if (before < accessory.threshold && accessory.threshold <= after) accessory,
  ]..sort((a, b) => a.threshold.compareTo(b.threshold));
}
