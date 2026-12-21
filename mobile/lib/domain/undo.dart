// The undo rule, as src/domain/undo.ts: a point given by mistake can be undone for a short while
// after it was given (undoWindowMinutes in the game). The database applies the same limit.

/// How long is left to undo a point given at [givenAt], [Duration.zero] once it is too late.
Duration undoTimeLeft(DateTime givenAt, DateTime now, int windowMinutes) {
  if (windowMinutes <= 0) {
    throw RangeError.value(windowMinutes, 'windowMinutes', 'must be a positive number of minutes');
  }
  final window = Duration(minutes: windowMinutes);
  final left = givenAt.add(window).difference(now);
  // A point dated a little in the future (clocks out of step) still gets the full window only.
  if (left <= Duration.zero) return Duration.zero;
  return left > window ? window : left;
}

/// Whether a point given at [givenAt] can still be undone.
bool canUndo(DateTime givenAt, DateTime now, int windowMinutes) =>
    undoTimeLeft(givenAt, now, windowMinutes) > Duration.zero;
