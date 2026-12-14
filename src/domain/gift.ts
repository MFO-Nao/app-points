/** Rules of a gift of points, checked before any network call: how many, and why. */

export const REASON_MAX_LENGTH = 60;

/** True for a whole number of points, from 1 to `max` (from src/config/game.ts in the app). */
export function isGiftPoints(points: number, max: number): boolean {
  return Number.isInteger(points) && points >= 1 && points <= max;
}

/** Trims and collapses inner spaces, so " a mis  la table " is stored as "a mis la table". */
export function normalizeReason(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

/**
 * True for 1 to 60 characters once normalized, counted like the database does: « é » and « 👍 » are
 * one character, an emoji made of several (a family, a flag) counts each of them.
 */
export function isReason(input: string): boolean {
  const length = [...normalizeReason(input)].length;
  return length >= 1 && length <= REASON_MAX_LENGTH;
}
