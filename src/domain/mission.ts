/**
 * Rules of a mission: what a child has to do, by when, and for how many points.
 * Pure functions: the time comes in as a parameter, and every mission's state is derived from its
 * end, set by the database. Nothing needs to happen when the time is over: it is read.
 */

const MINUTE_MS = 60_000;
const HOUR = 60;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

/** The times of a mission, as the database set them. */
export type MissionTimes = { createdAt: Date; endsAt: Date };

/** What tells whether a mission runs: its end, and whether points already rewarded it. */
export type MissionState = { endsAt: Date; done: boolean };

/**
 * Where a mission stands: still to do, done (points rewarded it), or over without being done. Read
 * from its end and its points, never stored: every phone tells the same at the same time.
 */
export type MissionStatus = "running" | "done" | "expired";

export function missionStatus({ endsAt, done }: MissionState, now: Date): MissionStatus {
  if (done) return "done";
  return endsAt.getTime() > now.getTime() ? "running" : "expired";
}

/** Whether the child still has the mission to do: not done yet, and still time for it. */
export function isRunning(mission: MissionState, now: Date): boolean {
  return missionStatus(mission, now) === "running";
}

/** Whole minutes left, rounded up: « encore 1 min » until the very end. 0 once it is over. */
function minutesLeft(endsAt: Date, now: Date): number {
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / MINUTE_MS));
}

/** The time left, as a child is told it: « encore 2 j 5 h », « encore 3 h 05 », « encore 8 min ». */
export function remainingText(endsAt: Date, now: Date): string {
  const minutes = minutesLeft(endsAt, now);
  if (minutes >= DAY) {
    const days = Math.floor(minutes / DAY);
    const hours = Math.floor((minutes % DAY) / HOUR);
    return hours > 0 ? `encore ${days} j ${hours} h` : `encore ${days} j`;
  }
  if (minutes >= HOUR) {
    const hours = Math.floor(minutes / HOUR);
    const rest = minutes % HOUR;
    return rest > 0 ? `encore ${hours} h ${String(rest).padStart(2, "0")}` : `encore ${hours} h`;
  }
  return `encore ${minutes} min`;
}

/** Share of the time still left, from 1 when it starts to 0 when it is over. */
export function remainingRatio({ createdAt, endsAt }: MissionTimes, now: Date): number {
  const length = endsAt.getTime() - createdAt.getTime();
  if (length <= 0) return 0;
  return Math.min(1, Math.max(0, (endsAt.getTime() - now.getTime()) / length));
}

/**
 * The missions still running, the one that ends first first: it is the one the creature shows.
 * Missions ending at the same time keep a stable order, by id.
 */
export function runningMissions<M extends MissionState & { id: string }>(
  missions: readonly M[],
  now: Date,
): M[] {
  return missions
    .filter((mission) => isRunning(mission, now))
    .sort((a, b) => a.endsAt.getTime() - b.endsAt.getTime() || a.id.localeCompare(b.id));
}

/**
 * The missions a child sees: those running, the one ending first first, then those over and not yet
 * closed, the latest over first. Done missions have left.
 */
export function visibleMissions<M extends MissionState & { id: string }>(
  missions: readonly M[],
  now: Date,
): M[] {
  const expired = missions
    .filter((mission) => missionStatus(mission, now) === "expired")
    .sort((a, b) => b.endsAt.getTime() - a.endsAt.getTime() || a.id.localeCompare(b.id));
  return [...runningMissions(missions, now), ...expired];
}

/** The next time a mission's state changes on its own: the end of the first one running. */
export function nextEnd(
  missions: readonly (MissionState & { id: string })[],
  now: Date,
): Date | null {
  return runningMissions(missions, now)[0]?.endsAt ?? null;
}

/** Whether a child with `running` missions may get one more (`max` from src/config/game.ts). */
export function canLaunchMission(running: number, max: number): boolean {
  return running < max;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** A duration offered to the parent: « 30 minutes », « 1 heure », « 3 jours », « 1 semaine ». */
export function durationLabel(minutes: number): string {
  if (minutes % WEEK === 0) return plural(minutes / WEEK, "semaine", "semaines");
  if (minutes % DAY === 0) return plural(minutes / DAY, "jour", "jours");
  if (minutes % HOUR === 0) return plural(minutes / HOUR, "heure", "heures");
  if (minutes < HOUR) return plural(minutes, "minute", "minutes");
  return `${Math.floor(minutes / HOUR)} h ${String(minutes % HOUR).padStart(2, "0")}`;
}

/** How many missions are running, as the home page tells it: « 1 mission en cours ». */
export function runningCountText(count: number): string {
  return `${plural(count, "mission", "missions")} en cours`;
}
