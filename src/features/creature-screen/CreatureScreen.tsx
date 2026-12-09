"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Creature, { type CreatureHandle } from "@/components/creature/Creature";
import ProgressGauge from "@/components/ui/ProgressGauge";
import { PALETTES, STAGES, type CategoryId, type StageId } from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import { localPointsRepository, type LocalPointEvent } from "@/data/localPointsRepository";
import { progressFor, stageCrossed, totalPoints } from "@/domain/progress";
import EvolutionCelebration from "@/features/celebration/EvolutionCelebration";
import GivePointsSheet from "@/features/give-points/GivePointsSheet";

/** Nothing to show on the server: points live in the phone's local storage. */
const noEventsOnServer = () => null;

function pointsOf(childId: string, events: readonly LocalPointEvent[]): number {
  return totalPoints(events.filter((event) => event.childId === childId));
}

/** A child's creature, its progress towards the next stage, and the « Donner des points » sheet. */
export default function CreatureScreen({ child }: { child: Child }) {
  const allEvents = useSyncExternalStore(
    localPointsRepository.subscribe,
    localPointsRepository.loadEvents,
    noEventsOnServer,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [celebrated, setCelebrated] = useState<StageId | null>(null);
  const creature = useRef<CreatureHandle>(null);

  const total = useMemo(
    () => (allEvents === null ? null : pointsOf(child.id, allEvents)),
    [allEvents, child.id],
  );

  // Wait for the stored points rather than flash an egg with 0 points.
  if (total === null) return <main className="flex-1" aria-busy="true" />;

  const before: number = total;
  const { stage, next, pointsToNext, ratio } = progressFor(before, STAGES);
  const palette = PALETTES.find((candidate) => candidate.id === child.color);
  const remaining = next
    ? `Encore ${pointsToNext} points avant ${next.label}`
    : "Forme finale atteinte";

  function give(categoryId: CategoryId) {
    localPointsRepository.addEvent(child.id, categoryId);
    setSheetOpen(false);
    creature.current?.react();
    const after = pointsOf(child.id, localPointsRepository.loadEvents());
    const reached = stageCrossed(before, after, STAGES);
    if (reached) setCelebrated(reached.id);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex w-full items-center gap-2">
        <Link
          href="/"
          aria-label="Retour aux enfants"
          className="-ml-3 flex min-h-11 min-w-11 items-center justify-center text-3xl font-extrabold"
        >
          ‹
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">{child.firstName}</h1>
      </header>
      <Creature
        ref={creature}
        stage={stage.id}
        color={child.color}
        interactive
        className="w-full max-w-xs"
      />
      <section aria-label="Progression" className="flex w-full flex-col gap-2">
        <p className="flex items-baseline justify-between">
          <span className="text-2xl font-extrabold">{stage.label}</span>
          <span className="text-foreground/70 text-lg font-bold" data-testid="total">
            {total} pts
          </span>
        </p>
        <ProgressGauge
          ratio={ratio}
          color={palette?.body ?? "currentColor"}
          label={next ? `Progression vers ${next.label}` : "Progression"}
          valueText={remaining}
        />
        <p className="text-foreground/70">{remaining}</p>
      </section>
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="bg-foreground text-background mt-auto min-h-14 w-full rounded-2xl text-lg font-extrabold active:scale-[0.98]"
      >
        Donner des points
      </button>
      <GivePointsSheet open={sheetOpen} onClose={() => setSheetOpen(false)} onGive={give} />
      {celebrated && (
        <EvolutionCelebration
          stage={celebrated}
          color={child.color}
          onClose={() => setCelebrated(null)}
        />
      )}
    </main>
  );
}
