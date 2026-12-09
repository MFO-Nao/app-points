import { CATEGORIES } from "@/config/game";
import type { Giver } from "@/data/pointsRepository";

/** The category's label, or « Autre » for a category this version of the game no longer has. */
export function categoryLabel(categoryId: string): string {
  return CATEGORIES.find((category) => category.id === categoryId)?.label ?? "Autre";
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
