// Rules of a meal (ADR 0028): a creature that has eaten stays full for a while, then is hungry
// again, and each meal brings a poop to clean some time later. Pure functions: the time comes in as
// a parameter, and everything is read from the meals' times, set by the database. No gauge goes
// down: a creature is never « starving », only hungry.

/// A meal as the rules read it: whose, when it was eaten, and whether its poop was cleaned.
abstract interface class Digested {
  String get id;
  String get childId;
  DateTime get eatenAt;
  bool get cleaned;
}

/// When the creature of [childId] ate last, or null if it never did.
DateTime? lastMealAt(Iterable<Digested> meals, String childId) {
  DateTime? last;
  for (final meal in meals) {
    if (meal.childId == childId && (last == null || meal.eatenAt.isAfter(last))) {
      last = meal.eatenAt;
    }
  }
  return last;
}

/// Until when a creature that ate at [eatenAt] stays full.
DateTime fullUntil(DateTime eatenAt, int fullMinutes) =>
    eatenAt.add(Duration(minutes: fullMinutes));

/// Whether the creature is still full at [now]: « Nourrir » waits until it is hungry again.
bool isFull(DateTime? lastMeal, DateTime now, int fullMinutes) =>
    lastMeal != null && fullUntil(lastMeal, fullMinutes).isAfter(now);

/// When the poop of a meal eaten at [eatenAt] appears.
DateTime poopAt(DateTime eatenAt, int delayMinutes) => eatenAt.add(Duration(minutes: delayMinutes));

/// The poops the creature of [childId] shows at [now]: one for each meal eaten at least
/// [delayMinutes] ago and not cleaned yet, the oldest first. Only the [max] last poops that appeared
/// count: older ones are gone, cleaned or not, so cleaning those shown is always enough. Read from
/// the meals' times, never stored: a poop appears even when no phone is open.
List<M> visiblePoops<M extends Digested>(
  Iterable<M> meals,
  String childId,
  DateTime now,
  int delayMinutes,
  int max,
) {
  final appeared = [
    for (final meal in meals)
      if (meal.childId == childId && !poopAt(meal.eatenAt, delayMinutes).isAfter(now)) meal,
  ]..sort((a, b) => a.eatenAt.compareTo(b.eatenAt));
  return [
    for (final meal in appeared.skip(appeared.length > max ? appeared.length - max : 0))
      if (!meal.cleaned) meal,
  ];
}

/// When the next poop of the creature of [childId] appears after [now], or null if none is coming.
DateTime? nextPoopAt(Iterable<Digested> meals, String childId, DateTime now, int delayMinutes) {
  DateTime? next;
  for (final meal in meals) {
    if (meal.childId != childId || meal.cleaned) continue;
    final at = poopAt(meal.eatenAt, delayMinutes);
    if (at.isAfter(now) && (next == null || at.isBefore(next))) next = at;
  }
  return next;
}
