"use client";

import Creature from "@/components/creature/Creature";
import HatchingEgg from "@/components/creature/HatchingEgg";
import { PALETTES, STAGES, type PaletteId, type StageId } from "@/config/game";
import styles from "./celebration.module.css";
import CelebrationDialog from "./CelebrationDialog";

/** A warm accent shared by every palette, as for the hearts. */
export const ACCENT = "#d85a30";

type EvolutionCelebrationProps = {
  /** Stage just reached. The baby stage plays the hatching. */
  stage: StageId;
  color: PaletteId;
  onClose: () => void;
};

/** Full-screen announcement of a new stage. Any tap closes it. */
export default function EvolutionCelebration({ stage, color, onClose }: EvolutionCelebrationProps) {
  const palette = PALETTES.find((candidate) => candidate.id === color);
  const stageLabel = STAGES.find((candidate) => candidate.id === stage)?.label;
  if (!palette || !stageLabel) throw new Error(`Unknown stage or color: ${stage}, ${color}`);
  // Reaching the first stage after the egg is hatching.
  const hatching = stage === STAGES[1].id;

  return (
    <CelebrationDialog
      title={hatching ? "Ton œuf a éclos !" : "Ta créature a grandi !"}
      tones={[palette.body, palette.dark, ACCENT]}
      onClose={onClose}
    >
      {hatching ? (
        <HatchingEgg color={color} className="w-full max-w-xs" />
      ) : (
        <div className={`${styles.grow} w-full max-w-xs`}>
          <Creature stage={stage} color={color} className="w-full" />
        </div>
      )}
      <p
        data-testid="celebration-stage"
        className={`${styles.reveal} text-5xl font-extrabold`}
        style={{ color: palette.dark, animationDelay: hatching ? "1.4s" : "0.4s" }}
      >
        {stageLabel}
      </p>
    </CelebrationDialog>
  );
}
