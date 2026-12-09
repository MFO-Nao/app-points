import type { PointsFailure } from "@/data/pointsRepository";

/** Why the totals could not be read. */
export const POINTS_LOAD_MESSAGES: Record<PointsFailure, string> = {
  network: "Pas de connexion. Vérifie le réseau et réessaie.",
  unknown: "Un problème est survenu. Réessaie dans un instant.",
};

/** Why points could not be given: nothing was recorded, so the parent can simply try again. */
export const POINTS_GIVE_MESSAGES: Record<PointsFailure, string> = {
  network: "Pas de connexion : les points ne sont pas enregistrés. Réessaie.",
  unknown: "Un problème est survenu : les points ne sont pas enregistrés. Réessaie.",
};
