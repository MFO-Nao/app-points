import { PAST_CATEGORIES } from "@/config/game";
import type { Giver, PointEvent } from "@/data/pointsRepository";

/** The category of the points a mission gave: their reason is the mission's text. */
export const MISSION_CATEGORY = "mission";

/** The category of the points a finished routine gave (US-46): their reason is its name. */
export const ROUTINE_CATEGORY = "routine";

/**
 * The categories of the points a care gave (US-43), as the database writes them, and what the
 * history says. They are never undone: the meal or the poop would not come back.
 */
export const CARE_LABELS: Readonly<Record<string, string>> = {
  meal: "A mangé",
  poop: "A nettoyé un caca",
};

/** Points a parent can undo within the window: given by hand or for a mission, not for a care. */
export function isUndoableKind({ categoryId }: Pick<PointEvent, "categoryId">): boolean {
  return !Object.hasOwn(CARE_LABELS, categoryId);
}

/**
 * Why the points were given: what the parent wrote, the mission done (« Mission : lire »), the
 * routine finished (« Routine : routine du soir ») or, for
 * points given before parents wrote a reason, the label of the category (« Autre » when this version
 * of the game does not know it).
 */
export function reasonLabel({ reason, categoryId }: Pick<PointEvent, "reason" | "categoryId">) {
  if (reason !== null && categoryId === MISSION_CATEGORY) return `Mission : ${lowerFirst(reason)}`;
  if (reason !== null && categoryId === ROUTINE_CATEGORY) return `Routine : ${lowerFirst(reason)}`;
  if (reason === null && Object.hasOwn(CARE_LABELS, categoryId)) return CARE_LABELS[categoryId];
  return reason ?? PAST_CATEGORIES.find(({ id }) => id === categoryId)?.label ?? "Autre";
}

function lowerFirst(text: string): string {
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

/** Who gave the point, without ever showing an e-mail address. */
export const GIVER_LABELS: Record<Giver, string> = {
  me: "Toi",
  other: "L'autre parent",
  unknown: "Un parent",
};

const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" });

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** « Aujourd'hui 14:32 », « Hier 09:10 », then « lun. 7 déc. 18:00 », in the phone's time zone. */
export function givenAtLabel(givenAt: Date, now: Date): string {
  const days = Math.round((startOfDay(now) - startOfDay(givenAt)) / 86_400_000);
  const prefix = days === 0 ? "Aujourd'hui" : days === 1 ? "Hier" : day.format(givenAt);
  return `${prefix} ${time.format(givenAt)}`;
}
