import type { DataFailure } from "@/data/result";
import type { UndoFailure } from "@/data/pointsRepository";

/** Why points could not be given: nothing was recorded, so the parent can simply try again. */
export const POINTS_GIVE_MESSAGES: Record<DataFailure, string> = {
  network: "Pas de connexion : les points ne sont pas enregistrés. Réessaie.",
  unknown: "Un problème est survenu : les points ne sont pas enregistrés. Réessaie.",
};

/** Why a point could not be undone: it still counts. */
export const POINTS_UNDO_MESSAGES: Record<UndoFailure, string> = {
  network: "Pas de connexion : le point n'est pas annulé. Réessaie.",
  unknown: "Un problème est survenu : le point n'est pas annulé. Réessaie.",
  "too-late": "Trop tard pour annuler ce point.",
};
