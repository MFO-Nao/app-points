/** Sign-in input rules, checked before any network call. */

/** Trims and lowercases an e-mail address. */
export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

/** True for a plausible e-mail address: something@domain.tld, without spaces. */
export function isEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(input));
}

/** Removes the spaces people (or iOS autofill) may put inside a code. */
export function normalizeCode(input: string): string {
  return input.replace(/\s+/g, "");
}

/** True for exactly 6 digits, once spaces are removed. */
export function isSixDigitCode(input: string): boolean {
  return /^\d{6}$/.test(normalizeCode(input));
}
