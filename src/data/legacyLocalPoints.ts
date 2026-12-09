/**
 * Until US-10 the points were kept in the phone's local storage. They are now in Supabase, and the
 * local ones (test points of the first iteration) are not carried over: forget them.
 */
export const LEGACY_POINTS_KEYS = ["eclo.pointEvents.v1", "eclo.pointEvents.v2"] as const;

export function forgetLocalPoints(storage: Pick<Storage, "removeItem"> | null): void {
  try {
    LEGACY_POINTS_KEYS.forEach((key) => storage?.removeItem(key));
  } catch {
    // Storage blocked: there is nothing to forget.
  }
}
