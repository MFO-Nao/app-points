/** Child first-name rules, checked before any network call. */

export const FIRST_NAME_MAX_LENGTH = 30;

/** Trims and collapses inner spaces, so " Léa  Rose " is stored as "Léa Rose". */
export function normalizeFirstName(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

/** True for 1 to 30 characters once normalized (accents and emoji count as one). */
export function isFirstName(input: string): boolean {
  const length = [...normalizeFirstName(input)].length;
  return length >= 1 && length <= FIRST_NAME_MAX_LENGTH;
}
