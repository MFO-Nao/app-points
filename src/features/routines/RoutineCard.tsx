"use client";

import RoutineIcon from "@/components/routine/RoutineIcon";
import { shortPointsText } from "@/domain/pointsText";
import type { Routine } from "@/data/routinesRepository";
import { doneText, untilText } from "@/domain/routine";

type RoutineCardProps = {
  routine: Routine;
  /** The gestures ticked today, from 0. */
  ticked: readonly number[];
  onToggle: (taskIndex: number) => void;
};

/**
 * A routine showing now, under the creature (US-45): its picture, name, points and end, and a box
 * per gesture to tick with a touch. VoiceOver reads each gesture with its state, and the progress.
 */
export default function RoutineCard({ routine, ticked, onToggle }: RoutineCardProps) {
  const done = ticked.length;
  const total = routine.tasks.length;
  const headingId = `routine-${routine.id}`;

  return (
    <section
      aria-labelledby={headingId}
      className="bg-surface flex w-full flex-col gap-2 rounded-3xl p-4 text-left"
      data-testid="routine-card"
    >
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
    </section>
  );
}
