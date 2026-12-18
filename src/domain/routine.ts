/**
 * Rules of a routine (US-44), checked before any network call: its name, its things to do, its
 * days and its times. Days are a set of bits, Monday first (bit 0) to Sunday (bit 6); times are
 * minutes from midnight, on the phone's clock.
 */

import { normalizeReason } from "./gift";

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
  const points = `${routine.points} ${routine.points < 2 ? "point" : "points"}`;
  return [
    daysLabel(routine.days),
    `${timeLabel(routine.startsMinutes)} – ${timeLabel(routine.endsMinutes)}`,
    gesturesText(routine.tasks.length),
    points,
  ].join(" · ");
}
