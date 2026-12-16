import type { DataFailure } from "@/data/result";

/** What any screen says when a request fails; a screen adds what was not done, when it matters. */
export const DATA_MESSAGES: Record<DataFailure, string> = {
  network: "Pas de connexion. Vérifie le réseau et réessaie.",
  unknown: "Un problème est survenu. Réessaie dans un instant.",
};
