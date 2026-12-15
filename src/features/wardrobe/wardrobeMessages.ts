import type { ChildrenFailure } from "@/data/childrenRepository";

/** Why an outfit could not be saved: the creature is back in its previous outfit. */
export const WARDROBE_MESSAGES: Record<ChildrenFailure, string> = {
  network: "Pas de connexion : la tenue n'est pas enregistrée. Réessaie.",
  unknown: "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
  "invalid-first-name": "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
  "invalid-species": "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
  "invalid-color": "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
  "too-many-children": "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
};
