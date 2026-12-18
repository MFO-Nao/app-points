import type { DataFailure } from "@/data/result";
import type { SaveFailure } from "@/data/routinesRepository";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";

/** What the sheet says when a routine could not be saved. */
export function saveMessage(reason: SaveFailure, firstName: string, max: number): string {
  if (reason === "too-many") return `${firstName} a déjà ${max} routines : c'est le maximum.`;
  if (reason === "gone") return "Cette routine a été supprimée sur l'autre téléphone.";
  return `La routine n'a pas été enregistrée. ${DATA_MESSAGES[reason]}`;
}

/** What the sheet says when a routine could not be deleted. */
export function deleteMessage(reason: DataFailure): string {
  return `La routine n'a pas été supprimée. ${DATA_MESSAGES[reason]}`;
}
