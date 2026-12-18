"use client";

import { useState } from "react";
import type { Routine } from "@/data/routinesRepository";
import { localDay, nextRoutineChange, showingRoutines, tickedIndexes } from "@/domain/routine";
import { useNow } from "@/features/missions/useNow";
import { routinesOf, ticksOf, useRoutines } from "./RoutinesContext";

/** A routine showing now, with the gestures ticked today. */
export type ShownRoutine = { routine: Routine; ticked: readonly number[] };

/**
 * A child's routines showing now, on the phone's clock: each appears at its start and goes at its
 * end, even while the screen stays open. Ticking says when it could not be saved.
 */
export function useChildRoutines(childId: string) {
  const routines = useRoutines();
  const mine = routinesOf(routines.state, childId);
  const now = useNow((current) => nextRoutineChange(mine, current));
  const day = localDay(now);
  const ticks = ticksOf(routines.state);
  const [error, setError] = useState<string | null>(null);

  const shown: ShownRoutine[] = showingRoutines(mine, now).map((routine) => ({
    routine,
    ticked: tickedIndexes(ticks, routine, day),
  }));

  async function toggle(routine: Routine, taskIndex: number) {
    setError(null);
    const tick = { routineId: routine.id, day, taskIndex };
    const ticked = tickedIndexes(ticks, routine, day).includes(taskIndex);
    const result = ticked ? await routines.untick(tick) : await routines.tick(tick);
    if (!result.ok) {
      setError(
        result.reason === "gone"
          ? "Cette routine a changé sur l'autre téléphone."
          : "La case n'a pas pu être enregistrée. Vérifie le réseau et réessaie.",
      );
    }
  }

  return { shown, error, toggle };
}
