import type { PointsFailure } from "@/data/pointsRepository";

/** Why the totals or the history could not be read. */
export const POINTS_LOAD_MESSAGES: Record<PointsFailure, string> = {
  network: "Pas de connexion. Vérifie le réseau et réessaie.",
  unknown: "Un problème est survenu. Réessaie dans un instant.",
  "too-late": "Un problème est survenu. Réessaie dans un instant.",
};

/** Why points could not be given: nothing was recorded, so the parent can simply try again. */
export const POINTS_GIVE_MESSAGES: Record<PointsFailure, string> = {
  network: "Pas de connexion : les points ne sont pas enregistrés. Réessaie.",
  unknown: "Un problème est survenu : les points ne sont pas enregistrés. Réessaie.",
  "too-late": "Un problème est survenu : les points ne sont pas enregistrés. Réessaie.",
};

/** Why a point could not be undone: it still counts. */
export const POINTS_UNDO_MESSAGES: Record<PointsFailure, string> = {
  network: "Pas de connexion : le point n'est pas annulé. Réessaie.",
  unknown: "Un problème est survenu : le point n'est pas annulé. Réessaie.",
  "too-late": "Trop tard pour annuler ce point.",
};
