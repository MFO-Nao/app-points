"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import Creature from "@/components/creature/Creature";
import { PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import SettingsLink from "@/components/ui/SettingsLink";
import { STAGES } from "@/config/game";
import { APP_NAME } from "@/config/theme";
import { localPointsRepository } from "@/data/localPointsRepository";
import { stageFor, totalPoints } from "@/domain/progress";
import { useChildren } from "./ChildrenContext";
import { CHILDREN_MESSAGES } from "./childrenMessages";

const noEventsOnServer = () => null;

/** Home: every child of the family with their creature, and a way to add one. */
export default function ChildrenScreen() {
  const { state, reload } = useChildren();
  const events = useSyncExternalStore(
    localPointsRepository.subscribe,
    localPointsRepository.loadEvents,
    noEventsOnServer,
  );

  if (state.status === "loading" || events === null) {
    return <main className="flex-1" aria-busy="true" />;
  }

  return (
    <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex min-h-11 items-center justify-between">
        <h1 className="text-3xl font-extrabold tracking-tight">{APP_NAME}</h1>
        <SettingsLink className="-mr-3" />
      </header>

      {state.status === "failed" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <p role="alert" className="text-danger text-lg font-bold">
            {CHILDREN_MESSAGES[state.reason]}
          </p>
          <button type="button" onClick={reload} className={PRIMARY}>
            Réessayer
          </button>
        </div>
      ) : state.children.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <p className="text-lg">Ajoute ton premier enfant : il choisira la couleur de son œuf.</p>
          <Link href="/enfants/nouveau" className={`${PRIMARY} flex items-center justify-center`}>
            Ajouter un enfant
          </Link>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-4" aria-label="Enfants">
            {state.children.map((child) => {
              const total = totalPoints(events.filter((event) => event.childId === child.id));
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
