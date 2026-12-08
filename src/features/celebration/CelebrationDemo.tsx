"use client";

import { useState } from "react";
import type { StageId } from "@/config/game";
import EvolutionCelebration from "./EvolutionCelebration";

/** Buttons to replay the celebrations on the demo page, without touching real points. */
export default function CelebrationDemo() {
  const [stage, setStage] = useState<StageId | null>(null);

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
      {stage && <EvolutionCelebration stage={stage} color="mint" onClose={() => setStage(null)} />}
    </div>
  );
}
