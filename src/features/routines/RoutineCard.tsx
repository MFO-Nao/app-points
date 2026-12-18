"use client";

import type { AnimationEvent, CSSProperties } from "react";
import RoutineIcon from "@/components/routine/RoutineIcon";
import { pointsText, shortPointsText } from "@/domain/pointsText";
import type { Routine } from "@/data/routinesRepository";
import { doneText, finishedText, untilText } from "@/domain/routine";
import styles from "./routine-card.module.css";

/** Where the stars of a finished routine fly, and how they turn (pixels, degrees, milliseconds). */
const STARS = [
  { x: -120, y: -70, turn: -80, delay: 0 },
  { x: -70, y: -120, turn: 60, delay: 60 },
  { x: 0, y: -140, turn: -40, delay: 20 },
  { x: 70, y: -120, turn: 90, delay: 80 },
  { x: 120, y: -70, turn: -60, delay: 40 },
  { x: -130, y: 10, turn: 50, delay: 100 },
  { x: 130, y: 10, turn: -90, delay: 120 },
  { x: -60, y: 60, turn: 70, delay: 140 },
  { x: 60, y: 60, turn: -70, delay: 90 },
];

type RoutineCardProps = {
  routine: Routine;
  /** The child's first name, for « Bravo Léo ! ». */
  firstName: string;
  /** The gestures ticked today, from 0. */
  ticked: readonly number[];
  onToggle: (taskIndex: number) => void;
  /** The routine was just finished: stars spring and « +10 » flies, then `onFinishEnd`. */
  finishing: boolean;
  onFinishEnd: () => void;
  /** Why the last touch was not saved, written in the card (US-50). */
  error?: string | null;
};

/**
 * A routine showing now, under the creature (US-45): its picture, name, points and end, and a box
 * per gesture to tick with a touch. VoiceOver reads each gesture with its state, and the progress.
 * Once all are ticked, the routine is finished (US-46): the boxes stay ticked, and until its end
 * the card says « Bravo Léo ! Routine du soir terminée · +10 points ».
 */
export default function RoutineCard({
  routine,
  firstName,
  ticked,
  onToggle,
  finishing,
  onFinishEnd,
  error = null,
}: RoutineCardProps) {
  const done = ticked.length;
  const total = routine.tasks.length;
  const finished = done === total;
  const headingId = `routine-${routine.id}`;

  function endFinish(event: AnimationEvent<HTMLSpanElement>) {
    if (event.target === event.currentTarget) onFinishEnd();
  }

  return (
    <section
      aria-labelledby={headingId}
      className="bg-surface relative flex w-full flex-col gap-1 rounded-3xl px-4 py-3 text-left"
      data-testid="routine-card"
    >
      {finishing && (
        <>
          <p role="status" className="sr-only">
            Routine terminée ! {pointsText(routine.points)} pour toi.
          </p>
          <span aria-hidden="true" className={styles.stars} data-testid="routine-stars">
            {STARS.map(({ x, y, turn, delay }, index) => (
              <span
                key={index}
                style={
                  {
                    "--x": `${x}px`,
                    "--y": `${y}px`,
                    "--turn": `${turn}deg`,
                    animationDelay: `${delay}ms`,
                  } as CSSProperties
                }
              >
                <svg viewBox="0 0 24 24" width="18" height="18">
                  <path
                    d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z"
                    fill="#f2b33d"
                  />
                </svg>
              </span>
            ))}
          </span>
          <span
            aria-hidden="true"
            className={`${styles.plus} text-2xl font-extrabold`}
            data-testid="routine-plus"
            onAnimationEnd={endFinish}
          >
            +{routine.points}
          </span>
        </>
      )}
      <header className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white">
          <RoutineIcon icon={routine.icon} size={30} />
        </span>
        <h2 id={headingId} className="min-w-0 flex-1 truncate text-lg font-extrabold">
          {routine.name}
        </h2>
        <span className="bg-foreground text-background shrink-0 rounded-full px-3 py-0.5 text-sm font-bold">
          {shortPointsText(routine.points)}
        </span>
      </header>
      <p className="text-foreground/70 -mt-1 text-sm">{untilText(routine.endsMinutes)}</p>
      <ul className="flex flex-col gap-1">
        {routine.tasks.map((task, index) => {
          const checked = ticked.includes(index);
          return (
            <li key={`${index}-${task}`}>
              <label className="flex min-h-11 items-center gap-3 rounded-2xl px-1 active:scale-[0.98]">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={finished}
                  onChange={() => onToggle(index)}
                  className="accent-foreground size-7 shrink-0"
                />
                <span className={checked ? "text-foreground/60 line-through" : "font-bold"}>
                  {task}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {finished ? (
        <p className="text-center font-extrabold" data-testid="routine-finished">
          {finishedText(firstName, routine.name, routine.points)}
        </p>
      ) : (
        <p className="flex items-center gap-2">
          <span className="flex gap-1" aria-hidden="true">
            {routine.tasks.map((task, index) => (
              <span
                key={`${index}-${task}`}
                className={`size-2.5 rounded-full ${index < done ? "bg-foreground" : "bg-foreground/20"}`}
              />
            ))}
          </span>
          <span className="text-foreground/70 text-sm">{doneText(done, total)}</span>
        </p>
      )}
      {error && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
    </section>
  );
}
