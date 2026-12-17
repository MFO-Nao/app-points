import type { FeedFailure } from "@/data/mealsRepository";

/** Why the creature could not eat: no meal was recorded, so the child can try again. */
export const FEED_MESSAGES: Record<FeedFailure, string> = {
  network: "Pas de connexion : ta créature n'a pas mangé. Réessaie.",
  unknown: "Un problème est survenu : ta créature n'a pas mangé. Réessaie.",
  full: "J'ai le ventre plein !",
  gone: "Cet enfant n'est plus dans ta famille.",
};

/** What the full creature says under « Nourrir ». */
export const FULL_HINT = "J'ai le ventre plein !";

/** What VoiceOver reads once the creature has eaten. */
export const ateText = (firstName: string) => `Miam ! ${firstName} a bien mangé.`;
