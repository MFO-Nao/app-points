"use client";

import { useState } from "react";
import { PALETTES, type AccessoryId, type SpeciesId, type StageId } from "@/config/game";
import AccessoryCelebration from "./AccessoryCelebration";
import EvolutionCelebration from "./EvolutionCelebration";

/** Buttons to replay the celebrations on the demo page, without touching real points. */
export default function CelebrationDemo({ species }: { species: SpeciesId }) {
  const [stage, setStage] = useState<StageId | null>(null);
  const [accessory, setAccessory] = useState<AccessoryId | null>(null);

  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        onClick={() => setStage("baby")}
        className="bg-foreground text-background min-h-11 rounded-2xl px-5 font-bold"
      >
        Voir l&apos;éclosion
      </button>
      <button
        type="button"
        onClick={() => setStage("small")}
        className="min-h-11 rounded-2xl bg-white px-5 font-bold"
      >
        Voir une évolution
      </button>
      <button
        type="button"
        onClick={() => setAccessory("beanie")}
        className="min-h-11 rounded-2xl bg-white px-5 font-bold"
      >
        Voir un accessoire
      </button>
      {accessory && (
        <AccessoryCelebration
          accessory={accessory}
          color={PALETTES[0].id}
          onClose={() => setAccessory(null)}
        />
      )}
      {stage && (
        <EvolutionCelebration
          stage={stage}
          species={species}
          color={PALETTES[0].id}
          onClose={() => setStage(null)}
        />
      )}
    </div>
  );
}
