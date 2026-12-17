"use client";

import { useRef, useState } from "react";
import { MAX_VISIBLE_POOPS, POOP_DELAY_MINUTES } from "@/config/game";
import { nextPoopAt, visiblePoops } from "@/domain/meal";
import { useNow } from "@/features/missions/useNow";
import { CLEAN_MESSAGES } from "./careMessages";
import { digestedMeals } from "./digested";
import { useMeals } from "./MealsContext";

/** A poop on screen, in its place by the creature; `leaving` while it spins away, cleaned. */
export type ShownPoop = { id: string; slot: number; leaving: boolean };

/** A poop touched: it spins away while its cleaning is saved, then leaves the screen. */
type Leaving = { id: string; slot: number; spun: boolean; saved: boolean };

/**
 * A child's poops (US-40): those to show, read from the meals and the time, and their cleaning.
 * A poop touched keeps its place while it spins away, so the others never jump under the finger.
 */
export function usePoops(childId: string, onCleaned: () => void) {
  const { state, clean } = useMeals();
  const meals = digestedMeals(state);
  // Read again right when the next poop appears, so it shows on every phone at once.
  const now = useNow(nextPoopAt(meals, childId, new Date(), POOP_DELAY_MINUTES));
  const visible = visiblePoops(meals, childId, now, POOP_DELAY_MINUTES, MAX_VISIBLE_POOPS);
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Set at once, unlike state: a quick double tap must not clean twice.
  const cleaning = useRef(new Set<string>());

  // The poops leaving keep their slot; the others take the free ones, in order.
  const taken = new Set(leaving.map(({ slot }) => slot));
  const free = Array.from({ length: MAX_VISIBLE_POOPS }, (_, slot) => slot).filter(
    (slot) => !taken.has(slot),
  );
  const staying = visible.filter(({ id }) => !leaving.some((poop) => poop.id === id));
  const shown: ShownPoop[] = [
    ...leaving.filter(({ spun }) => !spun).map(({ id, slot }) => ({ id, slot, leaving: true })),
    ...staying.slice(0, free.length).map(({ id }, index) => ({
      id,
      slot: free[index],
      leaving: false,
    })),
  ];

  /** Forgets a poop gone once it has spun away and its cleaning is saved. */
  function settle(id: string, change: Partial<Leaving>) {
    setLeaving((current) =>
      current
        .map((poop) => (poop.id === id ? { ...poop, ...change } : poop))
        .filter((poop) => !(poop.spun && poop.saved)),
    );
  }

  async function cleanPoop(id: string, slot: number) {
    if (cleaning.current.has(id)) return;
    cleaning.current.add(id);
    setError(null);
    setLeaving((current) => [...current, { id, slot, spun: false, saved: false }]);
    const result = await clean(id);
    cleaning.current.delete(id);
    if (result.ok) {
      settle(id, { saved: true });
      return onCleaned();
    }
    // Cleaned or gone on the other phone: the meals read again take it away.
    if (result.reason === "cleaned" || result.reason === "gone") return settle(id, { saved: true });
    // Nothing was saved: the poop comes back to its place.
    setLeaving((current) => current.filter((poop) => poop.id !== id));
    setError(CLEAN_MESSAGES[result.reason]);
  }

  return {
    poops: shown,
    /** How many poops wait to be cleaned, for VoiceOver and the home card. */
    count: visible.length,
    error,
    clean: (id: string, slot: number) => void cleanPoop(id, slot),
    /** A poop has spun away. */
    gone: (id: string) => settle(id, { spun: true }),
  };
}
