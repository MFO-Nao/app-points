"use client";

import { useLayoutEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react";
import { pointsText } from "@/components/ui/pointsText";
import { remainingRatio, remainingText } from "@/domain/mission";
import type { TimedMission } from "./missionTimes";
import styles from "./mission-bubble.module.css";

type MissionBubbleProps = {
  mission: TimedMission;
  now: Date;
  /** The creature's color, for the ring of time. */
  color: string;
  /** The mission is being saved as done, or withdrawn: its buttons wait. */
  busy: boolean;
  /** Why the mission could not be done or withdrawn, or null. */
  error: string | null;
  /** The mission was just done: the bubble bursts into confetti, then calls `onBurstEnd`. */
  bursting: boolean;
  onComplete: () => void;
  onWithdraw: () => void;
  onBurstEnd: () => void;
};

/** Confetti flying out of the bubble: where each one lands (px) and how much it turns (deg). */
const CONFETTI = Array.from({ length: 16 }, (_, index) => {
  const angle = (index / 16) * 2 * Math.PI;
  const distance = 90 + (index % 3) * 35;
  return {
    x: Math.round(Math.cos(angle) * distance * 1.4),
    y: Math.round(Math.sin(angle) * distance),
    turn: (index % 2 ? 1 : -1) * (180 + index * 25),
    delay: (index % 4) * 40,
  };
});

/** Thickness of the ring of time, in pixels. */
const RING = 4;
/** Rounded corners of the bubble, in pixels: the ring follows them. */
const RADIUS = 28;

/**
 * The creature thinks of a mission: what to do, the points it promises and the time left, with a
 * ring around the bubble that empties as time goes by. The child touches « Mission accomplie »; a
 * parent can withdraw it, after confirming.
 */
export default function MissionBubble({
  mission: { mission, createdAt, endsAt },
  now,
  color,
  busy,
  error,
  bursting,
  onComplete,
  onWithdraw,
  onBurstEnd,
}: MissionBubbleProps) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const ratio = remainingRatio({ createdAt, endsAt }, now);
  const remaining = remainingText(endsAt, now);

  // The ring is drawn at the bubble's real size, so its corners stay round whatever the text.
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setSize({ width: element.offsetWidth, height: element.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function endBurst(event: AnimationEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onBurstEnd();
  }

  return (
    <section aria-label="Mission" className="relative flex w-full flex-col items-center">
      {bursting && (
        <>
          <p role="status" className="sr-only">
            Mission accomplie ! {pointsText(mission.points)} pour toi.
          </p>
          <span aria-hidden="true" className={styles.confetti} data-testid="mission-confetti">
            {CONFETTI.map(({ x, y, turn, delay }, index) => (
              <span
                key={index}
                style={
                  {
                    "--x": `${x}px`,
                    "--y": `${y}px`,
                    "--turn": `${turn}deg`,
                    animationDelay: `${delay}ms`,
                    background: index % 3 === 0 ? color : undefined,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        </>
      )}
      <div
        ref={box}
        data-bursting={bursting || undefined}
        onAnimationEnd={endBurst}
        className={`relative flex w-full flex-col items-center gap-1 rounded-[28px] bg-white px-5 pt-4 pb-3 text-center ${bursting ? styles.burst : ""}`}
      >
        {size && (
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible"
            width={size.width}
            height={size.height}
          >
            <rect
              x={RING / 2}
              y={RING / 2}
              width={size.width - RING}
              height={size.height - RING}
              rx={RADIUS - RING / 2}
              fill="none"
              strokeWidth={RING}
              className="stroke-foreground/10"
            />
            <rect
              data-testid="mission-ring"
              data-ratio={ratio.toFixed(3)}
              x={RING / 2}
              y={RING / 2}
              width={size.width - RING}
              height={size.height - RING}
              rx={RADIUS - RING / 2}
              fill="none"
              stroke={color}
              strokeWidth={RING}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={`${ratio} 1`}
            />
          </svg>
        )}
        <p className="text-xl font-extrabold [overflow-wrap:anywhere]">{mission.title}</p>
        <p className="text-foreground/70 font-bold">
          <span data-testid="mission-points">{pointsText(mission.points)}</span>
          <span aria-hidden="true"> · </span>
          <span className="sr-only">, </span>
          <span data-testid="mission-remaining">{remaining}</span>
        </p>
        {/* Kept in place while the bubble bursts, so the creature below does not move. */}
        <div
          inert={bursting}
          className={`flex w-full flex-col items-center ${bursting ? "invisible" : ""}`}
        >
          {confirming ? (
            <div className="flex w-full flex-col items-center gap-2 pt-1">
              <p className="font-bold">Retirer cette mission ? Aucun point ne bouge.</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onWithdraw}
                  className="min-h-11 rounded-full border-2 border-current px-4 font-bold disabled:opacity-60"
                >
                  {busy ? "Retrait…" : "Oui, retirer"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                  className="min-h-11 px-4 font-bold underline underline-offset-4 disabled:opacity-60"
                >
                  Garder
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={onComplete}
                className="bg-foreground text-background mt-2 min-h-14 w-full rounded-2xl text-lg font-extrabold active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? "Bravo…" : "Mission accomplie"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(true)}
                className="text-foreground/70 min-h-11 px-3 text-sm font-bold underline underline-offset-4 disabled:opacity-60"
              >
                Retirer la mission
              </button>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="text-danger text-sm font-bold">
            {error}
          </p>
        )}
      </div>
      {/* The thought rises from the creature below. */}
      <span aria-hidden="true" className={styles.thought}>
        <span />
        <span />
      </span>
    </section>
  );
}
