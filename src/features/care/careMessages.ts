import { pointsText } from "@/components/ui/pointsText";
import type { CleanFailure, FeedFailure } from "@/data/mealsRepository";

/** Why the creature could not eat: no meal was recorded, so the child can try again. */
export const FEED_MESSAGES: Record<FeedFailure, string> = {
  network: "Pas de connexion : ta créature n'a pas mangé. Réessaie.",
  unknown: "Un problème est survenu : ta créature n'a pas mangé. Réessaie.",
  full: "J'ai le ventre plein !",
  gone: "Cet enfant n'est plus dans ta famille.",
};

/** What the full creature says under « Nourrir ». */
export const FULL_HINT = FEED_MESSAGES.full;

/** What VoiceOver reads once the creature has eaten, with the points it brought (US-43). */
export const ateText = (firstName: string, points: number) =>
  `Miam ! ${firstName} a bien mangé. +${pointsText(points)}.`;

/** Why a poop could not be cleaned: it is still there, so the child can try again. */
export const CLEAN_MESSAGES: Record<Exclude<CleanFailure, "cleaned" | "gone">, string> = {
  network: "Pas de connexion : le caca n'est pas nettoyé. Réessaie.",
  unknown: "Un problème est survenu : le caca n'est pas nettoyé. Réessaie.",
};

/** What VoiceOver reads once a poop is cleaned. */
export const cleanedText = (firstName: string, points: number) =>
  `Tout propre ! ${firstName} est content. +${pointsText(points)}.`;

/** Why the creature could not go to bed, or wake up: it is back as it was, so the child can try again. */
export const SLEEP_MESSAGES: Record<"network" | "unknown", { bed: string; wake: string }> = {
  network: {
    bed: "Pas de connexion : ta créature ne s'est pas couchée. Réessaie.",
    wake: "Pas de connexion : ta créature ne s'est pas réveillée. Réessaie.",
  },
  unknown: {
    bed: "Un problème est survenu : ta créature ne s'est pas couchée. Réessaie.",
    wake: "Un problème est survenu : ta créature ne s'est pas réveillée. Réessaie.",
  },
};

/** What VoiceOver reads once the creature has gone to bed, or woken up. */
export const sleepText = (firstName: string, asleep: boolean) =>
  asleep ? `Bonne nuit ! ${firstName} dort.` : `Bonjour ! ${firstName} se réveille.`;
