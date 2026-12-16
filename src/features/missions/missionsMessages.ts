import type { CompleteFailure, LaunchFailure, RelaunchFailure } from "@/data/missionsRepository";
import type { DataFailure } from "@/data/result";

/** Why a mission could not be launched: nothing was recorded, so the parent can try again. */
export const MISSION_LAUNCH_MESSAGES: Record<LaunchFailure, string> = {
  network: "Pas de connexion : la mission n'est pas lancée. Réessaie.",
  unknown: "Un problème est survenu : la mission n'est pas lancée. Réessaie.",
  "too-many": "Cet enfant a déjà assez de missions en cours.",
};

/** Why a mission's points did not come: no point was given, so the child can try again. */
export const MISSION_COMPLETE_MESSAGES: Record<CompleteFailure, string> = {
  network: "Pas de connexion : les points ne sont pas donnés. Réessaie.",
  unknown: "Un problème est survenu : les points ne sont pas donnés. Réessaie.",
  done: "Cette mission est déjà accomplie : ses points sont donnés.",
  expired: "Le temps de cette mission est passé.",
  gone: "Cette mission a été retirée.",
};

/** Why a mission could not be relaunched: it stays over, as it was. */
export const MISSION_RELAUNCH_MESSAGES: Record<RelaunchFailure, string> = {
  network: "Pas de connexion : la mission n'est pas relancée. Réessaie.",
  unknown: "Un problème est survenu : la mission n'est pas relancée. Réessaie.",
  "too-many": "Cet enfant a déjà assez de missions en cours.",
  done: "Cette mission est déjà accomplie.",
  gone: "Cette mission a été fermée.",
  running: "Cette mission est de nouveau en cours.",
};

/** Why a mission could not be withdrawn: it is still running. */
export const MISSION_WITHDRAW_MESSAGES: Record<DataFailure, string> = {
  network: "Pas de connexion : la mission n'est pas retirée. Réessaie.",
  unknown: "Un problème est survenu : la mission n'est pas retirée. Réessaie.",
};

/** Why a mission whose time has passed could not be closed. */
export const MISSION_CLOSE_MESSAGES: Record<DataFailure, string> = {
  network: "Pas de connexion : la mission n'est pas fermée. Réessaie.",
  unknown: "Un problème est survenu : la mission n'est pas fermée. Réessaie.",
};
