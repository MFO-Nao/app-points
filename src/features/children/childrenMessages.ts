import type { NewChildFailure } from "@/data/childrenRepository";
import { FIRST_NAME_MAX_LENGTH } from "@/domain/child";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";

/** Why a child could not be added. */
export const NEW_CHILD_MESSAGES: Record<NewChildFailure, string> = {
  "invalid-first-name": `Écris le prénom (${FIRST_NAME_MAX_LENGTH} caractères au plus).`,
  "invalid-species": "Choisis un œuf.",
  "invalid-color": "Choisis une couleur.",
  // The limit is set by the database (supabase/migrations/20261215150637_abuse_limits.sql).
  "too-many-children": "La famille a déjà 20 enfants : impossible d'en ajouter un autre.",
  ...DATA_MESSAGES,
};
