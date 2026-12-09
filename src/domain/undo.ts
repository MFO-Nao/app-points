/**
 * Undo rule: a point given by mistake can be undone for a short while after it was given.
 * Pure functions: the window comes in as a parameter (UNDO_WINDOW_MINUTES of src/config/game.ts).
 */

const MINUTE_MS = 60_000;

function assertWindow(windowMinutes: number) {
  if (!Number.isFinite(windowMinutes) || windowMinutes <= 0) {
    throw new RangeError(`The undo window must be a positive number of minutes: ${windowMinutes}`);
  }
}

/** Milliseconds left to undo a point given at `givenAt`, 0 once it is too late. */
export function undoTimeLeft(givenAt: Date, now: Date, windowMinutes: number): number {
  assertWindow(windowMinutes);
  const left = givenAt.getTime() + windowMinutes * MINUTE_MS - now.getTime();
  // A point dated a little in the future (clocks out of step) still gets the full window only.
  return Math.min(Math.max(left, 0), windowMinutes * MINUTE_MS);
}

/** Whether a point given at `givenAt` can still be undone. */
export function canUndo(givenAt: Date, now: Date, windowMinutes: number): boolean {
  return undoTimeLeft(givenAt, now, windowMinutes) > 0;
}
