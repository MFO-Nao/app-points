"use client";

import RoutineIcon from "@/components/routine/RoutineIcon";
import type { Routine } from "@/data/routinesRepository";
import { doneText, untilText } from "@/domain/routine";

type RoutineLineProps = {
  routine: Routine;
  /** The gestures ticked today. */
  ticked: readonly number[];
  onUnfold: () => void;
  error: string | null;
};

/**
 * A routine folded in « Maintenant » (US-50), on one line: its picture, name, end, « 1/3 » and a
 * dot per gesture. A touch unfolds it; VoiceOver reads it with its progress, folded.
 */
export default function RoutineLine({ routine, ticked, onUnfold, error }: RoutineLineProps) {
  const done = ticked.length;
  const total = routine.tasks.length;
  return (
    <div className="flex w-full flex-col gap-1">
      <button
        type="button"
        aria-expanded={false}
        aria-label={`${routine.name}, ${doneText(done, total)}`}
        onClick={onUnfold}
        data-testid="routine-line"
        className="bg-surface flex min-h-14 w-full items-center gap-3 rounded-3xl px-3 py-2 text-left active:scale-[0.98]"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white">
          <RoutineIcon icon={routine.icon} size={26} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-extrabold">{routine.name}</span>
          <span className="text-foreground/70 text-sm">{untilText(routine.endsMinutes)}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-sm font-bold">
            {done}/{total}
          </span>
          <span className="flex gap-1">
            {routine.tasks.map((task, index) => (
              <span
                key={`${index}-${task}`}
                className={`size-2 rounded-full ${index < done ? "bg-foreground" : "bg-foreground/20"}`}
              />
            ))}
          </span>
        </span>
        <span aria-hidden="true" className="text-foreground/50 text-xl font-extrabold">
          ›
        </span>
      </button>
      {error && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
    </div>
  );
}
