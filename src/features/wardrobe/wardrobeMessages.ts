import type { DataFailure } from "@/data/result";

/** Why an outfit could not be saved: the creature is back in its previous outfit. */
export const WARDROBE_MESSAGES: Record<DataFailure, string> = {
  network: "Pas de connexion : la tenue n'est pas enregistrée. Réessaie.",
  unknown: "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
};
