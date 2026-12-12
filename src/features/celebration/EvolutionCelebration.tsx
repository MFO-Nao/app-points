"use client";

import { useState } from "react";
import Creature from "@/components/creature/Creature";
import HatchingEgg from "@/components/creature/HatchingEgg";
import {
  PALETTES,
  SPECIES,
  STAGES,
  type PaletteId,
  type SpeciesId,
  type StageId,
} from "@/config/game";
import styles from "./celebration.module.css";
import CelebrationDialog, { ACCENT } from "./CelebrationDialog";

type EvolutionCelebrationProps = {
  /** Stage just reached. The baby stage plays the hatching. */
  stage: StageId;
  species: SpeciesId;
  color: PaletteId;
  onClose: () => void;
};

/** Full-screen announcement of a new stage, and of the species at hatching. Any tap closes it. */
export default function EvolutionCelebration({
  stage,
  species,
  color,
  onClose,
}: EvolutionCelebrationProps) {
  const [revealed, setRevealed] = useState(false);
  const palette = PALETTES.find((candidate) => candidate.id === color);
  const stageLabel = STAGES.find((candidate) => candidate.id === stage)?.label;
  const reveal = SPECIES.find((candidate) => candidate.id === species)?.reveal;
  if (!palette || !stageLabel || !reveal) {
    throw new Error(`Unknown stage, species or color: ${stage}, ${species}, ${color}`);
  }
  // Reaching the first stage after the egg is hatching.
  const hatching = stage === STAGES[1].id;

  return (
    <CelebrationDialog
      title={hatching ? "Ton œuf a éclos !" : "Ta créature a grandi !"}
      tones={[palette.body, palette.dark, ACCENT]}
      sound="evolution"
      onClose={onClose}
    >
      {hatching ? (
        <HatchingEgg species={species} color={color} className="w-full max-w-xs" />
      ) : (
        <div className={`${styles.grow} w-full max-w-xs`}>
          <Creature stage={stage} species={species} color={color} className="w-full" />
        </div>
      )}
      {/* Shown and read aloud once the baby is out: until then, the species is a surprise. */}
      {hatching && (
        <p
          data-testid="celebration-species"
          aria-hidden={!revealed}
          onAnimationStart={() => setRevealed(true)}
          className={`${styles.reveal} text-4xl font-extrabold`}
          style={{ color: palette.dark, animationDelay: "1.4s" }}
        >
          {reveal}
        </p>
      )}
      <p
        data-testid="celebration-stage"
        className={`${styles.reveal} ${hatching ? "text-2xl" : "text-5xl"} font-extrabold`}
        style={{ color: palette.dark, animationDelay: hatching ? "1.4s" : "0.4s" }}
      >
        {stageLabel}
      </p>
    </CelebrationDialog>
  );
}
