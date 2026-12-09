import type { ChildrenFailure } from "@/data/childrenRepository";

export const CHILDREN_MESSAGES: Record<ChildrenFailure, string> = {
  "invalid-first-name": "Écris le prénom (30 caractères au plus).",
  "invalid-color": "Choisis une couleur.",
  network: "Pas de connexion. Vérifie le réseau et réessaie.",
  unknown: "Un problème est survenu. Réessaie dans un instant.",
};
