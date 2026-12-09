/** Family code rules, checked before any network call. */

/**
 * Letters and digits that cannot be mistaken for one another when read aloud or copied:
 * no 0/O, 1/I/L. Mirrored in the SQL that generates codes (supabase/migrations).
 */
export const FAMILY_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const FAMILY_CODE_LENGTH = 6;

/** A V1 family is two parents. */
export const MAX_PARENTS_PER_FAMILY = 2;

/** Uppercases and drops spaces and dashes, so "abc 23-4" and "ABC234" are the same code. */
export function normalizeFamilyCode(input: string): string {
  return input.replace(/[\s-]+/g, "").toUpperCase();
}

const codePattern = new RegExp(`^[${FAMILY_CODE_ALPHABET}]{${FAMILY_CODE_LENGTH}}$`);

/** True for 6 characters of the family code alphabet, once normalized. */
export function isFamilyCode(input: string): boolean {
  return codePattern.test(normalizeFamilyCode(input));
}
