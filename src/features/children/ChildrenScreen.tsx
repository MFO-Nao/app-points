"use client";

import Link from "next/link";
import { PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import SettingsLink from "@/components/ui/SettingsLink";
import { MAX_VISIBLE_POOPS, POOP_DELAY_MINUTES } from "@/config/game";
import { APP_NAME } from "@/config/theme";
import { visiblePoops } from "@/domain/meal";
import { digestedMeals } from "@/features/care/digested";
import { useMeals } from "@/features/care/MealsContext";
import { useSleeps } from "@/features/care/SleepsContext";
import { asleepOf } from "@/features/care/sleepsStore";
import { missionsOf, useMissions } from "@/features/missions/MissionsContext";
import { runningOf } from "@/features/missions/missionTimes";
import { useNow } from "@/features/missions/useNow";
import {
  localDay,
  nextRoutineChange,
  routineProgressText,
  showingRoutines,
  tickedIndexes,
} from "@/domain/routine";
import { routinesOf, ticksOf, useRoutines } from "@/features/routines/RoutinesContext";
import { totalOf, usePoints } from "@/features/points/PointsContext";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";
import ChildCard from "./ChildCard";
import { useChildren } from "./ChildrenContext";

/** Home: every child of the family with their creature, and a way to add one. */
export default function ChildrenScreen() {
  const { state, reload } = useChildren();
  const points = usePoints();
  // Missions are a bonus on the cards: while they are read, or if they cannot be, none show.
  const missions = useMissions();
  // The meals tell which creatures have a poop waiting: none while they are read.
  const meals = digestedMeals(useMeals().state);
  const sleeps = useSleeps().state;
  // Routines are a bonus too: the one showing now, the soonest ending, with its progress.
  const routines = useRoutines().state;
  const allRoutines = routines.status === "ready" ? routines.routines : [];
  const now = useNow((current) => nextRoutineChange(allRoutines, current));
  const routineOf = (childId: string) => {
    const [first] = showingRoutines(routinesOf(routines, childId), now);
    if (!first) return null;
    const done = tickedIndexes(ticksOf(routines), first, localDay(now)).length;
    return routineProgressText(done, first.tasks.length);
  };

  if (state.status === "loading" || points.state.status === "loading") {
    return <main className="flex-1" aria-busy="true" />;
  }
  // The children first: without them, the points have nothing to show.
  const failure =
    state.status === "failed"
      ? { message: DATA_MESSAGES[state.reason], retry: reload }
      : points.state.status === "failed"
        ? { message: DATA_MESSAGES[points.state.reason], retry: points.reload }
        : null;
  const children = state.status === "ready" ? state.children : [];
  const totals = points.state.status === "ready" ? points.state.totals : {};

  return (
    <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex min-h-11 items-center justify-between">
        <h1 className="text-3xl font-extrabold tracking-tight">{APP_NAME}</h1>
        <SettingsLink className="-mr-3" />
      </header>

      {failure ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <p role="alert" className="text-danger text-lg font-bold">
            {failure.message}
          </p>
          <button type="button" onClick={failure.retry} className={PRIMARY}>
            Réessayer
          </button>
        </div>
      ) : children.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <p className="text-lg">Ajoute ton premier enfant : il choisira la couleur de son œuf.</p>
          <Link href="/enfants/nouveau" className={`${PRIMARY} flex items-center justify-center`}>
            Ajouter un enfant
          </Link>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-4" aria-label="Enfants">
            {children.map((child) => (
              <li key={child.id}>
                <ChildCard
                  child={child}
                  total={totalOf(totals, child.id)}
                  missions={runningOf(missionsOf(missions.state, child.id), now).length}
                  routine={routineOf(child.id)}
                  asleep={asleepOf(sleeps, child.id)}
                  poop={
                    visiblePoops(meals, child.id, now, POOP_DELAY_MINUTES, MAX_VISIBLE_POOPS)
                      .length > 0
                  }
                />
              </li>
            ))}
          </ul>
          <Link href="/enfants/nouveau" className={`${SECONDARY} self-center`}>
            Ajouter un enfant
          </Link>
        </>
      )}
    </main>
  );
}
