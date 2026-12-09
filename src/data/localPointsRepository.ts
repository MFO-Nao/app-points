import { z } from "zod";
import { CATEGORIES, type CategoryId } from "@/config/game";

/**
 * Points journal kept in the phone's local storage (iteration 1, until Supabase in US-10).
 * One entry per point given, the same shape as the future `point_events` table.
 * There is no way to remove points: they only add up.
 */

// v2 (US-09): each point belongs to a child. Points of v1, given before children existed,
// are left behind; the local journal is replaced by the database in US-10.
const STORAGE_KEY = "eclo.pointEvents.v2";

const CATEGORY_IDS = CATEGORIES.map((category) => category.id) as [CategoryId, ...CategoryId[]];

const pointEventSchema = z.object({
  childId: z.uuid(),
  categoryId: z.enum(CATEGORY_IDS),
  points: z.number().int().positive(),
  givenAt: z.iso.datetime(),
});
const journalSchema = z.array(pointEventSchema);

export type LocalPointEvent = z.infer<typeof pointEventSchema>;

/** The part of the Web Storage API the repository needs. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export type LocalPointsRepository = {
  /** Every point given, to every child, oldest first. The same array until a point is added. */
  loadEvents(): readonly LocalPointEvent[];
  /** Records the points of a category for a child and returns the new entry. */
  addEvent(childId: string, categoryId: CategoryId): LocalPointEvent;
  /** Calls the listener after each change; returns a function that stops listening. */
  subscribe(listener: () => void): () => void;
};

export function createLocalPointsRepository(
  storage: KeyValueStorage | null,
  now: () => Date = () => new Date(),
): LocalPointsRepository {
  let cache: readonly LocalPointEvent[] | null = null;
  const listeners = new Set<() => void>();

  function readStorage(): readonly LocalPointEvent[] {
    try {
      const raw = storage?.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = journalSchema.safeParse(JSON.parse(raw));
      // Corrupted or unknown data: start from an empty journal rather than crash.
      return parsed.success ? parsed.data : [];
    } catch {
      return [];
    }
  }

  function loadEvents() {
    cache ??= readStorage();
    return cache;
  }

  function addEvent(childId: string, categoryId: CategoryId) {
    const category = CATEGORIES.find((candidate) => candidate.id === categoryId);
    if (!category) throw new Error(`Unknown category: ${categoryId}`);
    const event: LocalPointEvent = {
      childId,
      categoryId,
      points: category.points,
      givenAt: now().toISOString(),
    };
    cache = [...loadEvents(), event];
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(cache));
    } catch {
      // Storage full or unavailable: the point still counts until the app is closed.
    }
    listeners.forEach((listener) => listener());
    return event;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return { loadEvents, addEvent, subscribe };
}

/** The browser's local storage, or null on the server or when the browser blocks it. */
function browserStorage(): KeyValueStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Shared repository for the app. */
export const localPointsRepository = createLocalPointsRepository(browserStorage());
