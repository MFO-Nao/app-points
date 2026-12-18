"use client";

import { useState } from "react";
import type { Routine } from "@/data/routinesRepository";
import { localDay, nextRoutineChange, showingRoutines, tickedIndexes } from "@/domain/routine";
import { useNow } from "@/features/missions/useNow";
import { routinesOf, ticksOf, useRoutines } from "./RoutinesContext";
import { TICK_MESSAGES } from "./routinesMessages";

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
  // Why the last tick of a routine could not be saved: it goes with the routine's card.
  const [failure, setFailure] = useState<{ routineId: string; text: string } | null>(null);

  const shown: ShownRoutine[] = showingRoutines(mine, now).map((routine) => ({
    routine,
    ticked: tickedIndexes(ticks, routine, day),
  }));

  const error =
    failure && shown.some(({ routine }) => routine.id === failure.routineId) ? failure.text : null;

  async function toggle(routine: Routine, taskIndex: number) {
    setFailure(null);
    const tick = { routineId: routine.id, day, taskIndex };
    const ticked = tickedIndexes(ticks, routine, day).includes(taskIndex);
    const result = ticked ? await routines.untick(tick) : await routines.tick(tick);
    if (!result.ok) setFailure({ routineId: routine.id, text: TICK_MESSAGES[result.reason] });
  }

  return { shown, error, toggle };
}
