"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import Creature from "@/components/creature/Creature";
import HatchingEgg from "@/components/creature/HatchingEgg";
import { PALETTES, STAGES, type PaletteId, type StageId } from "@/config/game";
import styles from "./celebration.module.css";

/**
 * Confetti pieces, spread with fixed offsets rather than random ones so every render is the same.
 * Delays let the hatching finish before most pieces fall.
 */
const CONFETTI = Array.from({ length: 24 }, (_, index) => ({
  left: (index * 37 + 5) % 100,
  delay: 300 + ((index * 83) % 1200),
  duration: 1800 + (index % 5) * 250,
  round: index % 3 === 0,
  tone: index % 3,
}));
/** A warm accent shared by every palette, as for the hearts. */
const ACCENT = "#d85a30";

type EvolutionCelebrationProps = {
  /** Stage just reached. The baby stage plays the hatching. */
  stage: StageId;
  color: PaletteId;
  onClose: () => void;
};

/** Full-screen announcement of a new stage. Any tap closes it. */
export default function EvolutionCelebration({ stage, color, onClose }: EvolutionCelebrationProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const palette = PALETTES.find((candidate) => candidate.id === color);
  const stageLabel = STAGES.find((candidate) => candidate.id === stage)?.label;
  if (!palette || !stageLabel) throw new Error(`Unknown stage or color: ${stage}, ${color}`);
  // Reaching the first stage after the egg is hatching.
  const hatching = stage === STAGES[1].id;
  const tones = [palette.body, palette.dark, ACCENT];

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    title.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="celebration-title"
      className={styles.dialog}
      onClick={() => dialog.current?.close()}
      onClose={onClose}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {CONFETTI.map((piece, index) => (
          <span
            key={index}
            data-part="confetti"
            className={`${styles.confetti} ${piece.round ? "size-3 rounded-full" : "h-4 w-2 rounded-sm"}`}
            style={
              {
                left: `${piece.left}%`,
                backgroundColor: tones[piece.tone],
                animationDelay: `${piece.delay}ms`,
                animationDuration: `${piece.duration}ms`,
              } satisfies CSSProperties
            }
          />
        ))}
      </div>
      <div className="relative flex h-full flex-col items-center justify-center gap-4 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
        <h2
          ref={title}
          id="celebration-title"
          tabIndex={-1}
          className="text-3xl font-extrabold tracking-tight outline-none"
        >
          {hatching ? "Ton œuf a éclos !" : "Ta créature a grandi !"}
        </h2>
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
        <p className="text-foreground/60 mt-6">Touche pour continuer</p>
      </div>
    </dialog>
  );
}
