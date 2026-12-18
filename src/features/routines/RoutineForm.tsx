"use client";

import { useRef, useState, type FormEvent } from "react";
import RoutineIcon from "@/components/routine/RoutineIcon";
import { INPUT, PRIMARY } from "@/components/ui/formStyles";
import {
  DEFAULT_POINTS_PER_GIFT,
  DEFAULT_ROUTINE_END_MINUTES,
  DEFAULT_ROUTINE_START_MINUTES,
  MAX_POINTS_PER_GIFT,
  MAX_ROUTINE_TASKS,
  ROUTINE_ICONS,
  type RoutineIconId,
} from "@/config/game";
import type { Routine, RoutineDraft } from "@/data/routinesRepository";
import {
  EVERY_DAY,
  hasDay,
  isDays,
  isRoutineName,
  isRoutineTask,
  isWindow,
  normalizeText,
  ROUTINE_NAME_MAX_LENGTH,
  ROUTINE_TASK_MAX_LENGTH,
  timeChoices,
  timeLabel,
  toggleDay,
  WEEK_DAYS,
} from "@/domain/routine";
import PointsSlider from "@/features/give-points/PointsSlider";

type RoutineFormProps = {
  /** The routine to change, or none for a new one. */
  routine?: Routine;
  busy: boolean;
  /** Why the routine could not be saved, or null. What was typed stays, to try again. */
  error: string | null;
  onSave: (routine: RoutineDraft) => void;
};

const ERROR = "text-danger text-sm font-bold";
const CHIP =
  "has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-foreground/40 bg-surface flex items-center justify-center rounded-full font-bold has-focus-visible:outline-2";
const SELECT = `${INPUT} appearance-none`;

const TIMES = timeChoices();

// Each task line keeps a key of its own, so removing one keeps the focus and text of the others.
let lastKey = 0;
const line = (text: string) => ({ key: ++lastKey, text });

/** A routine's name, picture, things to do, days, hours and points, and « Enregistrer ». */
export default function RoutineForm({ routine, busy, error, onSave }: RoutineFormProps) {
  const [name, setName] = useState(routine?.name ?? "");
  const [icon, setIcon] = useState<RoutineIconId>(routine?.icon ?? ROUTINE_ICONS[0].id);
  const [lines, setLines] = useState(() => (routine ? routine.tasks : [""]).map(line));
  const tasks = lines.map(({ text }) => text);
  const [days, setDays] = useState(routine?.days ?? EVERY_DAY);
  const [starts, setStarts] = useState(routine?.startsMinutes ?? DEFAULT_ROUTINE_START_MINUTES);
  const [ends, setEnds] = useState(routine?.endsMinutes ?? DEFAULT_ROUTINE_END_MINUTES);
  const [points, setPoints] = useState(routine?.points ?? DEFAULT_POINTS_PER_GIFT);
  // Nothing is said before the first attempt; then the messages follow what is typed.
  const [tried, setTried] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const nameError = tried && !isRoutineName(name);
  const taskErrors = tasks.map((task) => tried && !isRoutineTask(task));
  const tooMany = tasks.length > MAX_ROUTINE_TASKS;
  const daysError = tried && !isDays(days);
  const timesError = tried && !isWindow(starts, ends);

  function setTask(index: number, value: string) {
    setLines((current) => current.map((l, i) => (i === index ? { ...l, text: value } : l)));
  }

  function removeTask(index: number) {
    setLines((current) => current.filter((_, i) => i !== index));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    // The first field that is wrong, to fix it at once.
    const badTask = tasks.findIndex((task) => !isRoutineTask(task));
    if (tooMany) return;
    const wrong = !isRoutineName(name)
      ? "routine-name"
      : badTask >= 0
        ? `routine-task-${badTask}`
        : !isDays(days)
          ? "routine-day-0"
          : !isWindow(starts, ends)
            ? "routine-starts"
            : null;
    if (wrong) return form.current?.querySelector<HTMLElement>(`#${wrong}`)?.focus();
    onSave({
      name: normalizeText(name),
      icon,
      tasks: tasks.map(normalizeText),
      points,
      days,
      startsMinutes: starts,
      endsMinutes: ends,
    });
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-5 text-left">
      <div className="flex flex-col gap-2">
        <label htmlFor="routine-name" className="font-bold">
          Nom
        </label>
        <input
          id="routine-name"
          type="text"
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="next"
          placeholder="Par exemple : routine du soir"
          readOnly={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={nameError}
          aria-describedby={nameError ? "routine-name-error" : undefined}
          className={INPUT}
        />
        {nameError && (
          <p id="routine-name-error" role="alert" className={ERROR}>
            Écris le nom de la routine, en {ROUTINE_NAME_MAX_LENGTH} caractères au plus.
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Image</legend>
        <div className="grid grid-cols-6 gap-2">
          {ROUTINE_ICONS.map(({ id, label }) => (
            <label key={id} className={`${CHIP} aspect-square min-h-11 rounded-2xl`}>
              <input
                type="radio"
                name="routine-icon"
                value={id}
                checked={icon === id}
                disabled={busy}
                onChange={() => setIcon(id)}
                aria-label={label}
                className="sr-only"
              />
              <span className="flex size-10 items-center justify-center rounded-xl bg-white">
                <RoutineIcon icon={id} size={30} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Gestes</legend>
        <ol className="flex flex-col gap-2">
          {lines.map(({ key, text: task }, index) => (
            <li key={key} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <input
                  id={`routine-task-${index}`}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="sentences"
                  enterKeyHint="next"
                  aria-label={`Geste ${index + 1}`}
                  placeholder={index === 0 ? "Par exemple : se laver les dents" : undefined}
                  readOnly={busy}
                  value={task}
                  onChange={(event) => setTask(index, event.target.value)}
                  aria-invalid={taskErrors[index]}
                  aria-describedby={taskErrors[index] ? `routine-task-error-${index}` : undefined}
                  className={INPUT}
                />
                {tasks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTask(index)}
                    disabled={busy}
                    aria-label={`Retirer le geste ${index + 1}`}
                    className="bg-surface flex size-11 shrink-0 items-center justify-center rounded-full text-2xl font-extrabold active:scale-95"
                  >
                    ×
                  </button>
                )}
              </div>
              {taskErrors[index] && (
                <p id={`routine-task-error-${index}`} role="alert" className={ERROR}>
                  Écris le geste, en {ROUTINE_TASK_MAX_LENGTH} caractères au plus.
                </p>
              )}
            </li>
          ))}
        </ol>
        {tooMany && (
          <p role="alert" className={ERROR}>
            Retire des gestes : {MAX_ROUTINE_TASKS} au plus.
          </p>
        )}
        {tasks.length < MAX_ROUTINE_TASKS && (
          <button
            type="button"
            onClick={() => setLines((current) => [...current, line("")])}
            disabled={busy}
            className="border-foreground/30 min-h-11 rounded-2xl border-2 border-dashed font-bold"
          >
            + Ajouter un geste
          </button>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Jours</legend>
        <div className="flex justify-between gap-1">
          {WEEK_DAYS.map(({ short, label }, day) => (
            <label key={label} className={`${CHIP} size-11`}>
              <input
                id={`routine-day-${day}`}
                type="checkbox"
                checked={hasDay(days, day)}
                disabled={busy}
                onChange={() => setDays((current) => toggleDay(current, day))}
                aria-label={label}
                aria-invalid={daysError}
                aria-describedby={daysError ? "routine-days-error" : undefined}
                className="sr-only"
              />
              <span aria-hidden="true">{short}</span>
            </label>
          ))}
        </div>
        {daysError && (
          <p id="routine-days-error" role="alert" className={ERROR}>
            Choisis au moins un jour.
          </p>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Horaires</legend>
        <div className="flex items-center gap-2">
          <label htmlFor="routine-starts" className="shrink-0">
            De
          </label>
          <select
            id="routine-starts"
            value={starts}
            disabled={busy}
            onChange={(event) => setStarts(Number(event.target.value))}
            aria-invalid={timesError}
            aria-describedby={timesError ? "routine-times-error" : undefined}
            className={SELECT}
          >
            {TIMES.map((minutes) => (
              <option key={minutes} value={minutes}>
                {timeLabel(minutes)}
              </option>
            ))}
          </select>
          <label htmlFor="routine-ends" className="shrink-0">
            à
          </label>
          <select
            id="routine-ends"
            value={ends}
            disabled={busy}
            onChange={(event) => setEnds(Number(event.target.value))}
            aria-invalid={timesError}
            aria-describedby={timesError ? "routine-times-error" : undefined}
            className={SELECT}
          >
            {TIMES.map((minutes) => (
              <option key={minutes} value={minutes}>
                {timeLabel(minutes)}
              </option>
            ))}
          </select>
        </div>
        {timesError && (
          <p id="routine-times-error" role="alert" className={ERROR}>
            La routine finit après son début, le même jour.
          </p>
        )}
      </fieldset>

      <PointsSlider
        id="routine-points"
        label="Points"
        points={points}
        max={MAX_POINTS_PER_GIFT}
        disabled={busy}
        onChange={setPoints}
      />
      {error && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={PRIMARY}>
        {busy ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
