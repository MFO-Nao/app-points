"use client";

import { useRef, useState, type FormEvent } from "react";
import { INPUT, PRIMARY } from "@/components/ui/formStyles";
import {
  DEFAULT_POINTS_PER_GIFT,
  MAX_POINTS_PER_GIFT,
  MISSION_DURATIONS_MINUTES,
} from "@/config/game";
import type { NewMission } from "@/data/missionsRepository";
import { isReason, normalizeReason, REASON_MAX_LENGTH } from "@/domain/gift";
import { durationLabel } from "@/domain/mission";
import PointsSlider from "@/features/give-points/PointsSlider";

type LaunchMissionFormProps = {
  busy: boolean;
  /** Why the last mission could not be launched, or null. What was chosen stays, to try again. */
  error: string | null;
  onLaunch: (mission: NewMission) => void;
};

const COMPACT = "group-data-compact:min-h-11";

/** The duration chosen at first: the one in the middle of those the game offers. */
const FIRST_DURATION = MISSION_DURATIONS_MINUTES[Math.floor(MISSION_DURATIONS_MINUTES.length / 2)];

/** What to do, how long the child has, how many points it is worth, and « Lancer ». */
export default function LaunchMissionForm({ busy, error, onLaunch }: LaunchMissionFormProps) {
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState<number>(FIRST_DURATION);
  const [points, setPoints] = useState<number>(DEFAULT_POINTS_PER_GIFT);
  // Nothing is said before the first attempt; then the message follows what is typed.
  const [tried, setTried] = useState(false);
  const titleField = useRef<HTMLInputElement>(null);

  const titleError = tried && !isReason(title);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    if (!isReason(title)) return titleField.current?.focus();
    onLaunch({ title: normalizeReason(title), points, durationMinutes: duration });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 group-data-compact:gap-2">
      <div className="flex flex-col gap-2 group-data-compact:gap-1">
        <label htmlFor="mission-title" className="font-bold">
          Mission
        </label>
        <input
          ref={titleField}
          id="mission-title"
          type="text"
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
          placeholder="Par exemple : ranger ta chambre"
          readOnly={busy}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={titleError}
          aria-describedby={titleError ? "mission-title-error" : undefined}
          className={`${INPUT} ${COMPACT}`}
        />
        {titleError && (
          <p
            id="mission-title-error"
            role="alert"
            className="text-danger text-sm font-bold group-data-compact:text-xs"
          >
            Écris la mission, en {REASON_MAX_LENGTH} caractères au plus.
          </p>
        )}
      </div>
      <fieldset className="flex flex-col gap-2 group-data-compact:gap-1">
        <legend className="mb-2 font-bold group-data-compact:mb-1">Temps</legend>
        <div className="flex flex-wrap gap-2">
          {MISSION_DURATIONS_MINUTES.map((minutes) => (
            <label
              key={minutes}
              className="has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-foreground/40 bg-surface flex min-h-11 items-center rounded-full px-4 font-bold has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="mission-duration"
                value={minutes}
                checked={duration === minutes}
                disabled={busy}
                onChange={() => setDuration(minutes)}
                className="sr-only"
              />
              {durationLabel(minutes)}
            </label>
          ))}
        </div>
      </fieldset>
      <PointsSlider
        id="mission-points"
        label="Points"
        points={points}
        max={MAX_POINTS_PER_GIFT}
        disabled={busy}
        onChange={setPoints}
      />
      {error && (
        <p role="alert" className="text-danger text-center font-bold group-data-compact:text-sm">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${PRIMARY} ${COMPACT}`}>
        {busy ? "Envoi…" : "Lancer"}
      </button>
    </form>
  );
}
