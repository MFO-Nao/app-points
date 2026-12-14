/** True when a parent typed the word that confirms an action without return, in any case. */
export function isConfirmedBy(word: string, input: string): boolean {
  return input.trim().toUpperCase() === word;
}
