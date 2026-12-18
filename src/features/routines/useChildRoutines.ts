"use client";

import { useEffect, useRef, useState } from "react";
import type { Routine } from "@/data/routinesRepository";
import { localDay, nextRoutineChange, showingRoutines, tickedIndexes } from "@/domain/routine";
import { useNow } from "@/features/missions/useNow";
import { usePoints } from "@/features/points/PointsContext";
import { playSound } from "@/features/sound/soundPlayer";
import { routinesOf, ticksOf, useRoutines } from "./RoutinesContext";
import { TICK_MESSAGES } from "./routinesMessages";

/** Longer than the stars of a finished routine (routine-card.module.css), which normally end it. */
const FINISH_FALLBACK_MS = 2000;

/** A routine showing now, with the gestures ticked today. */
export type ShownRoutine = { routine: Routine; ticked: readonly number[] };

/** A routine just finished, its stars flying; the total shown waits for them to land. */
export type Finish = { routineId: string; points: number; totalBefore: number };

/**
 * A child's routines showing now, on the phone's clock: each appears at its start and goes at its
 * end, even while the screen stays open. The last gesture ticked finishes the routine (US-46):
 * its points come, with stars and a sound. Ticking says when it could not be saved.
 */
export function useChildRoutines(childId: string) {
  const routines = useRoutines();
  const { earned } = usePoints();
  const mine = routinesOf(routines.state, childId);
  const now = useNow((current) => nextRoutineChange(mine, current));
  const day = localDay(now);
  const ticks = ticksOf(routines.state);
  // Why the last tick of a routine could not be saved: it goes with the routine's card.
  const [failure, setFailure] = useState<{ routineId: string; text: string } | null>(null);
  const [finish, setFinish] = useState<Finish | null>(null);
  // Set at once, unlike state: a quick double tap must not send the last gesture twice.
  const sending = useRef(new Set<string>());

  // Should the stars never land (animations turned off), the points come all the same.
  useEffect(() => {
    if (!finish) return;
    const timer = setTimeout(() => setFinish(null), FINISH_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [finish]);

  const shown: ShownRoutine[] = showingRoutines(mine, now).map((routine) => ({
    routine,
    ticked: tickedIndexes(ticks, routine, day),
  }));

  // Written in the card of its routine (US-50).
  const shownFailure =
    failure && shown.some(({ routine }) => routine.id === failure.routineId) ? failure : null;
  const error = shownFailure?.text ?? null;
  const errorRoutineId = shownFailure?.routineId ?? null;

  /** Ticks or unticks a gesture; `totalBefore` is the total shown, held while the stars fly. */
  async function toggle(routine: Routine, taskIndex: number, totalBefore: number) {
    const ticked = tickedIndexes(ticks, routine, day);
    // Finished, a routine keeps its gestures ticked.
    if (ticked.length === routine.tasks.length) return;
    const key = `${routine.id}/${taskIndex}`;
    if (sending.current.has(key)) return;
    sending.current.add(key);
    setFailure(null);
    const tick = { routineId: routine.id, day, taskIndex };
    const result = ticked.includes(taskIndex)
      ? await routines.untick(tick)
      : await routines.tick(tick);
    sending.current.delete(key);
    if (!result.ok) {
      return setFailure({ routineId: routine.id, text: TICK_MESSAGES[result.reason] });
    }
    // The last gesture: the routine is finished, and its points were given with it.
    if (result.value) {
      setFinish({ routineId: routine.id, points: result.value.points, totalBefore });
      earned(result.value);
      playSound("success");
    }
  }

  return { shown, error, errorRoutineId, toggle, finish, onFinishEnd: () => setFinish(null) };
}
