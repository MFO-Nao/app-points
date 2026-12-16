import type { LaunchFailure } from "@/data/missionsRepository";
import type { DataFailure } from "@/data/result";

/** Why a mission could not be launched: nothing was recorded, so the parent can try again. */
export const MISSION_LAUNCH_MESSAGES: Record<LaunchFailure, string> = {
  network: "Pas de connexion : la mission n'est pas lancée. Réessaie.",
  unknown: "Un problème est survenu : la mission n'est pas lancée. Réessaie.",
  "too-many": "Cet enfant a déjà assez de missions en cours.",
};

/** Why a mission could not be withdrawn: it is still running. */
export const MISSION_WITHDRAW_MESSAGES: Record<DataFailure, string> = {
  network: "Pas de connexion : la mission n'est pas retirée. Réessaie.",
  unknown: "Un problème est survenu : la mission n'est pas retirée. Réessaie.",
};
