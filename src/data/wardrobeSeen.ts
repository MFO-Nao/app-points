import { browserStorage } from "./browserStorage";
import { z } from "./zod";

/**
 * How many accessories each child had unlocked when the wardrobe was last opened (US-48), so that
 * « ＋ » shows a dot for the new ones. Kept on the phone: each parent sees what is new to them.
 */

export const WARDROBE_SEEN_KEY = "eclo.wardrobe-seen.v1";

type SeenStorage = Pick<Storage, "getItem" | "setItem">;

const seenSchema = z.record(z.string(), z.number().int().nonnegative());

export type WardrobeSeen = {
  /** The number unlocked when this child's wardrobe was last opened, or null if never. */
  seen(childId: string): number | null;
  mark(childId: string, unlocked: number): void;
  /** For useSyncExternalStore: calls `listener` when a count changes. */
  subscribe(listener: () => void): () => void;
};

export function createWardrobeSeen(storage: () => SeenStorage | null): WardrobeSeen {
  const listeners = new Set<() => void>();
  // Kept in memory too, so it holds for this visit even if storage is blocked.
  let current: Record<string, number> | null = null;

  function all(): Record<string, number> {
    if (current) return current;
    try {
      const parsed = seenSchema.safeParse(
        JSON.parse(storage()?.getItem(WARDROBE_SEEN_KEY) ?? "{}"),
      );
      current = parsed.success ? parsed.data : {};
    } catch {
      current = {};
    }
    return current;
  }

  function seen(childId: string): number | null {
    return all()[childId] ?? null;
  }

  function mark(childId: string, unlocked: number) {
    if (seen(childId) === unlocked) return;
    current = { ...all(), [childId]: unlocked };
    try {
      storage()?.setItem(WARDROBE_SEEN_KEY, JSON.stringify(current));
    } catch {
      // Storage blocked: remembered until the app is closed.
    }
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { seen, mark, subscribe };
}

/** Shared for the app. */
export const wardrobeSeen = createWardrobeSeen(browserStorage);
