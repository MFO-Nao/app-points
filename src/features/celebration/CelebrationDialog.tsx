"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { playSound } from "@/features/sound/soundPlayer";
import type { SoundName } from "@/features/sound/sounds";
import styles from "./celebration.module.css";

/**
 * Confetti pieces, spread with fixed offsets rather than random ones so every render is the same.
 * Delays let the opening animation finish before most pieces fall.
 */
const CONFETTI = Array.from({ length: 24 }, (_, index) => ({
  left: (index * 37 + 5) % 100,
  delay: 300 + ((index * 83) % 1200),
  duration: 1800 + (index % 5) * 250,
  round: index % 3 === 0,
  tone: index % 3,
}));

/** A warm accent shared by every palette, as for the hearts. */
export const ACCENT = "#d85a30";

type CelebrationDialogProps = {
  title: string;
  /** The three confetti colours. */
  tones: readonly [string, string, string];
  /** Played as the celebration opens, if sounds are on. */
  sound: SoundName;
  onClose: () => void;
  children: ReactNode;
};

/** Full-screen celebration with confetti, shared by every kind of celebration. Any tap closes it. */
export default function CelebrationDialog({
  title,
  tones,
  sound,
  onClose,
  children,
}: CelebrationDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    heading.current?.focus();
    playSound(sound);
  }, [sound]);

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
          ref={heading}
          id="celebration-title"
          tabIndex={-1}
          className="text-3xl font-extrabold tracking-tight outline-none"
        >
          {title}
        </h2>
        {children}
        <p className="text-foreground/60 mt-6">Touche pour continuer</p>
      </div>
    </dialog>
  );
}
