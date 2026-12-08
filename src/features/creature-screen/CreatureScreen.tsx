"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Creature, { type CreatureHandle } from "@/components/creature/Creature";
import ProgressGauge from "@/components/ui/ProgressGauge";
import { PALETTES, STAGES, type CategoryId, type PaletteId, type StageId } from "@/config/game";
import { authRepository } from "@/data/authRepository";
import { localPointsRepository } from "@/data/localPointsRepository";
import { progressFor, stageCrossed, totalPoints } from "@/domain/progress";
import EvolutionCelebration from "@/features/celebration/EvolutionCelebration";
import GivePointsSheet from "@/features/give-points/GivePointsSheet";

/** Until children and their colors exist (US-09), the local creature is mint. */
const LOCAL_CREATURE_COLOR: PaletteId = "mint";

/** Nothing to show on the server: points live in the phone's local storage. */
const noEventsOnServer = () => null;

/** One creature, its progress towards the next stage, and the « Donner des points » sheet. */
export default function CreatureScreen() {
  const events = useSyncExternalStore(
    localPointsRepository.subscribe,
    localPointsRepository.loadEvents,
    noEventsOnServer,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [celebrated, setCelebrated] = useState<StageId | null>(null);
  const creature = useRef<CreatureHandle>(null);

  // Wait for the stored points rather than flash an egg with 0 points.
  if (events === null) return <main className="flex-1" aria-busy="true" />;

  const total = totalPoints(events);
  const { stage, next, pointsToNext, ratio } = progressFor(total, STAGES);
  const palette = PALETTES.find((candidate) => candidate.id === LOCAL_CREATURE_COLOR);
  const remaining = next
    ? `Encore ${pointsToNext} points avant ${next.label}`
    : "Forme finale atteinte";

  function give(categoryId: CategoryId) {
    localPointsRepository.addEvent(categoryId);
    setSheetOpen(false);
    creature.current?.react();
    const after = totalPoints(localPointsRepository.loadEvents());
    const reached = stageCrossed(total, after, STAGES);
    if (reached) setCelebrated(reached.id);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-6 pt-10 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <h1 className="sr-only">Ma créature</h1>
      <Creature
        ref={creature}
        stage={stage.id}
        color={LOCAL_CREATURE_COLOR}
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
      <button
        type="button"
        onClick={() => authRepository.signOut()}
        className="text-foreground/60 -mt-2 min-h-11 px-4 font-bold underline underline-offset-4"
      >
        Se déconnecter
      </button>
      <GivePointsSheet open={sheetOpen} onClose={() => setSheetOpen(false)} onGive={give} />
      {celebrated && (
        <EvolutionCelebration
          stage={celebrated}
          color={LOCAL_CREATURE_COLOR}
          onClose={() => setCelebrated(null)}
        />
      )}
    </main>
  );
}
