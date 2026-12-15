import type { ChildrenFailure } from "@/data/childrenRepository";
import { FIRST_NAME_MAX_LENGTH } from "@/domain/child";

export const CHILDREN_MESSAGES: Record<ChildrenFailure, string> = {
  "invalid-first-name": `Écris le prénom (${FIRST_NAME_MAX_LENGTH} caractères au plus).`,
  "invalid-species": "Choisis un œuf.",
  "invalid-color": "Choisis une couleur.",
  // The limit is set by the database (supabase/migrations/20261215150637_abuse_limits.sql).
  "too-many-children": "La famille a déjà 20 enfants : impossible d'en ajouter un autre.",
  network: "Pas de connexion. Vérifie le réseau et réessaie.",
  unknown: "Un problème est survenu. Réessaie dans un instant.",
};
