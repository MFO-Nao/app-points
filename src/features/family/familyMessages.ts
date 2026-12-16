import type { FamilyFailure } from "@/data/familyRepository";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";

export const FAMILY_MESSAGES: Record<FamilyFailure, string> = {
  "invalid-code": "Le code fait 6 caractères, lettres et chiffres.",
  "not-found": "Aucune famille avec ce code. Vérifie-le avec l'autre parent.",
  full: "Cette famille a déjà deux parents.",
  "already-in-family": "Tu fais déjà partie d'une famille.",
  "too-many-attempts": "Trop d'essais. Réessaie dans une heure.",
  ...DATA_MESSAGES,
};
