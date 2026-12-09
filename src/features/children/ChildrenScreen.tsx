"use client";

import Link from "next/link";
import Creature from "@/components/creature/Creature";
import { PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import SettingsLink from "@/components/ui/SettingsLink";
import { STAGES } from "@/config/game";
import { APP_NAME } from "@/config/theme";
import { stageFor } from "@/domain/progress";
import { totalOf, usePoints } from "@/features/points/PointsContext";
import { POINTS_LOAD_MESSAGES } from "@/features/points/pointsMessages";
import { useChildren } from "./ChildrenContext";
import { CHILDREN_MESSAGES } from "./childrenMessages";

/** Home: every child of the family with their creature, and a way to add one. */
export default function ChildrenScreen() {
  const { state, reload } = useChildren();
  const points = usePoints();

  if (state.status === "loading" || points.state.status === "loading") {
    return <main className="flex-1" aria-busy="true" />;
  }
  // The children first: without them, the points have nothing to show.
  const failure =
    state.status === "failed"
      ? { message: CHILDREN_MESSAGES[state.reason], retry: reload }
      : points.state.status === "failed"
        ? { message: POINTS_LOAD_MESSAGES[points.state.reason], retry: points.reload }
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
            {children.map((child) => {
              const total = totalOf(totals, child.id);
              const stage = stageFor(total, STAGES);
              return (
                <li key={child.id}>
                  <Link
                    href={`/enfants/${child.id}`}
                    aria-label={`${child.firstName}, ${stage.label.toLowerCase()}, ${total} points`}
                    className="flex flex-col items-center gap-1 rounded-3xl bg-white px-3 pt-3 pb-4 active:scale-[0.98]"
                  >
                    <Creature stage={stage.id} color={child.color} className="w-full" />
                    <span className="text-xl font-extrabold">{child.firstName}</span>
                    <span className="text-foreground/70 text-sm">
                      {stage.label} · {total} pts
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link href="/enfants/nouveau" className={`${SECONDARY} self-center`}>
            Ajouter un enfant
          </Link>
        </>
      )}
    </main>
  );
}
