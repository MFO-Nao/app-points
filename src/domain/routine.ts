/**
 * Rules of a routine (US-44), checked before any network call: its name, its things to do, its
 * days and its times. Days are a set of bits, Monday first (bit 0) to Sunday (bit 6); times are
 * minutes from midnight, on the phone's clock.
 */

import { normalizeReason } from "./gift";
import { pointsText } from "./pointsText";

export const ROUTINE_NAME_MAX_LENGTH = 30;
export const ROUTINE_TASK_MAX_LENGTH = 40;

/** Every day of the week. */
export const EVERY_DAY = 0b1111111;

/** Times offered, every quarter of an hour. */
export const TIME_STEP_MINUTES = 15;

/** A day of the week, Monday first. */
export const WEEK_DAYS = [
  { short: "L", label: "lundi" },
  { short: "M", label: "mardi" },
  { short: "M", label: "mercredi" },
  { short: "J", label: "jeudi" },
  { short: "V", label: "vendredi" },
  { short: "S", label: "samedi" },
  { short: "D", label: "dimanche" },
] as const;

/** Trims and collapses inner spaces, as for the reason of a gift. */
export const normalizeText = normalizeReason;

function lengthBetween(input: string, max: number): boolean {
  const length = [...normalizeText(input)].length;
  return length >= 1 && length <= max;
}

/** 1 to 30 characters once normalized. */
export function isRoutineName(input: string): boolean {
  return lengthBetween(input, ROUTINE_NAME_MAX_LENGTH);
}

/** 1 to 40 characters once normalized. */
export function isRoutineTask(input: string): boolean {
  return lengthBetween(input, ROUTINE_TASK_MAX_LENGTH);
}

/** 1 to `max` things to do, each one valid. */
export function areRoutineTasks(tasks: readonly string[], max: number): boolean {
  return tasks.length >= 1 && tasks.length <= max && tasks.every(isRoutineTask);
}

/** At least one day, and no bit beyond Sunday. */
export function isDays(days: number): boolean {
  return Number.isInteger(days) && days >= 1 && days <= EVERY_DAY;
}

/** Adds or removes a day (0 for Monday). */
export function toggleDay(days: number, day: number): number {
  return days ^ (1 << day);
}

export function hasDay(days: number, day: number): boolean {
  return (days & (1 << day)) !== 0;
}

/** The day of a date on the phone's clock, Monday first (0) to Sunday (6). */
export function weekDayOf(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** A start and an end on the same day, on the quarter hour, the end after the start. */
export function isWindow(start: number, end: number): boolean {
  const onStep = (minutes: number) =>
    Number.isInteger(minutes) &&
    minutes >= 0 &&
    minutes < 1440 &&
    minutes % TIME_STEP_MINUTES === 0;
  return onStep(start) && onStep(end) && end > start;
}

/** « 19 h », « 8 h 15 ». */
export function timeLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, "0")}`;
}

/** « 19:00 », as a time field shows it. */
export function timeValue(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Every time offered, from 0:00 to 23:45. */
export function timeChoices(): number[] {
  return Array.from({ length: 1440 / TIME_STEP_MINUTES }, (_, i) => i * TIME_STEP_MINUTES);
}

/**
 * The days, said simply: « Tous les jours », « Du lundi au vendredi », « Le samedi et le dimanche »,
 * « Le mercredi », « Lundi, mercredi et vendredi ».
 */
export function daysLabel(days: number): string {
  if (days === EVERY_DAY) return "Tous les jours";
  const chosen = WEEK_DAYS.map((day, i) => ({ ...day, i })).filter(({ i }) => hasDay(days, i));
  // A run of at least three days in a row reads as a span.
  const first = chosen[0].i;
  const last = chosen[chosen.length - 1].i;
  if (chosen.length >= 3 && last - first + 1 === chosen.length) {
    return `Du ${WEEK_DAYS[first].label} au ${WEEK_DAYS[last].label}`;
  }
  const labels = chosen.map(({ label }) => label);
  if (labels.length === 1) return `Le ${labels[0]}`;
  if (labels.length === 2) return `Le ${labels[0]} et le ${labels[1]}`;
  const text = `${labels.slice(0, -1).join(", ")} et ${labels[labels.length - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** « 4 gestes », « 1 geste ». */
export function gesturesText(count: number): string {
  return `${count} ${count < 2 ? "geste" : "gestes"}`;
}

/** A routine in one line: « Tous les jours · 19 h – 21 h · 4 gestes · 10 points ». */
export function routineSummary(routine: {
  days: number;
  startsMinutes: number;
  endsMinutes: number;
  tasks: readonly string[];
  points: number;
}): string {
  return [
    daysLabel(routine.days),
    `${timeLabel(routine.startsMinutes)} – ${timeLabel(routine.endsMinutes)}`,
    gesturesText(routine.tasks.length),
    pointsText(routine.points),
  ].join(" · ");
}

/** When a routine comes back and shows. */
export type RoutineTiming = { days: number; startsMinutes: number; endsMinutes: number };

/** The day of a date on the phone's clock, as the database keeps it: « 2026-12-18 ». */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Minutes since midnight on the phone's clock. */
export function minutesOf(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** True on a day the routine comes back, from its start until just before its end. */
export function isShowing(routine: RoutineTiming, now: Date): boolean {
  const minutes = minutesOf(now);
  return (
    hasDay(routine.days, weekDayOf(now)) &&
    minutes >= routine.startsMinutes &&
    minutes < routine.endsMinutes
  );
}

/** The routines showing now, the one ending first on top. */
export function showingRoutines<T extends RoutineTiming>(routines: readonly T[], now: Date): T[] {
  return routines
    .filter((routine) => isShowing(routine, now))
    .sort((a, b) => a.endsMinutes - b.endsMinutes);
}

/**
 * When the routines on screen next change: a start or an end later today, otherwise midnight,
 * when another day may bring others. Null without routines.
 */
export function nextRoutineChange(routines: readonly RoutineTiming[], now: Date): Date | null {
  if (routines.length === 0) return null;
  const minutes = minutesOf(now);
  const today = weekDayOf(now);
  const later = routines
    .filter((routine) => hasDay(routine.days, today))
    .flatMap((routine) => [routine.startsMinutes, routine.endsMinutes])
    .filter((time) => time > minutes);
  const at = new Date(now);
  if (later.length === 0) {
    at.setHours(24, 0, 0, 0);
    return at;
  }
  const next = Math.min(...later);
  at.setHours(Math.floor(next / 60), next % 60, 0, 0);
  return at;
}

/** « jusqu'à 21 h ». */
export function untilText(endsMinutes: number): string {
  return `jusqu'à ${timeLabel(endsMinutes)}`;
}

/** The routines that come back on the day of `date`, on the phone's clock. */
export function routinesOfDay<T extends Pick<RoutineTiming, "days">>(
  routines: readonly T[],
  date: Date,
): T[] {
  const day = weekDayOf(date);
  return routines.filter(({ days }) => hasDay(days, day));
}

/** How many routines come back today, as the « ＋ » sheet tells it: « 2 aujourd'hui ». */
export function todayRoutinesText(count: number): string {
  return count === 0 ? "Aucune aujourd'hui" : `${count} aujourd'hui`;
}

/** « 2 gestes faits sur 4 », as VoiceOver tells the progress. */
export function doneText(done: number, total: number): string {
  return `${done} ${done < 2 ? "geste fait" : "gestes faits"} sur ${total}`;
}

/** What a finished routine says until its end (US-46): « Bravo Léo ! Routine du soir terminée · +10 points ». */
export function finishedText(firstName: string, name: string, points: number): string {
  return `Bravo ${firstName} ! ${name} terminée · +${pointsText(points)}`;
}

/** A gesture ticked on a day, as the database keeps it. */
export type Tick = { routineId: string; day: string; taskIndex: number };

/** The gestures of a routine ticked on a day, in order; ticks of gestures it lost are ignored. */
export function tickedIndexes(
  ticks: readonly Tick[],
  routine: { id: string; tasks: readonly string[] },
  day: string,
): number[] {
  const indexes = ticks
    .filter((tick) => tick.routineId === routine.id && tick.day === day)
    .map(({ taskIndex }) => taskIndex)
    .filter((index) => index < routine.tasks.length);
  return [...new Set(indexes)].sort((a, b) => a - b);
}

/** « Routine : 2/4 », on the home page. */
export function routineProgressText(done: number, total: number): string {
  return `Routine : ${done}/${total}`;
}

/**
 * The routines unfolded in « Maintenant » (US-50), in their order: the one chosen, or else the
 * first unfinished, and every finished one, which keeps its « Bravo » until its end.
 */
export function unfoldedRoutines(
  routines: readonly { id: string; finished: boolean }[],
  chosen: string | null,
): string[] {
  const open =
    routines.find(({ id, finished }) => id === chosen && !finished) ??
    routines.find(({ finished }) => !finished);
  return routines.filter((routine) => routine.finished || routine === open).map(({ id }) => id);
}
