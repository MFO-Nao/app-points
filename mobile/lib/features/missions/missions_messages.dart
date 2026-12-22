import '../../data/children_repository.dart' show DataFailure;
import '../../data/missions_repository.dart';

/// Why a mission could not be launched: nothing was recorded, so the parent can try again.
const launchMessages = {
  LaunchFailure.network: "Pas de connexion : la mission n'est pas lancée. Réessaie.",
  LaunchFailure.unknown: "Un problème est survenu : la mission n'est pas lancée. Réessaie.",
  LaunchFailure.tooMany: 'Cet enfant a déjà assez de missions en cours.',
};

/// Why a mission's points did not come: no point was given, so the child can try again.
const completeMessages = {
  CompleteFailure.network: 'Pas de connexion : les points ne sont pas donnés. Réessaie.',
  CompleteFailure.unknown: 'Un problème est survenu : les points ne sont pas donnés. Réessaie.',
  CompleteFailure.done: 'Cette mission est déjà accomplie : ses points sont donnés.',
  CompleteFailure.expired: 'Le temps de cette mission est passé.',
  CompleteFailure.gone: 'Cette mission a été retirée.',
};

/// Why a mission could not be relaunched: it stays over, as it was.
const relaunchMessages = {
  RelaunchFailure.network: "Pas de connexion : la mission n'est pas relancée. Réessaie.",
  RelaunchFailure.unknown: "Un problème est survenu : la mission n'est pas relancée. Réessaie.",
  RelaunchFailure.tooMany: 'Cet enfant a déjà assez de missions en cours.',
  RelaunchFailure.done: 'Cette mission est déjà accomplie.',
  RelaunchFailure.gone: 'Cette mission a été fermée.',
  RelaunchFailure.running: 'Cette mission est de nouveau en cours.',
};

/// Why a mission could not be withdrawn: it is still running.
const withdrawMessages = {
  DataFailure.network: "Pas de connexion : la mission n'est pas retirée. Réessaie.",
  DataFailure.unknown: "Un problème est survenu : la mission n'est pas retirée. Réessaie.",
};

/// Why a mission whose time has passed could not be closed.
const closeMessages = {
  DataFailure.network: "Pas de connexion : la mission n'est pas fermée. Réessaie.",
  DataFailure.unknown: "Un problème est survenu : la mission n'est pas fermée. Réessaie.",
};
