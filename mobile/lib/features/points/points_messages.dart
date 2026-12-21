import '../../data/children_repository.dart' show DataFailure;
import '../../data/points_repository.dart' show UndoFailure;

/// Why points could not be given, as the web app's POINTS_GIVE_MESSAGES: nothing was recorded, so
/// the parent can simply try again.
const giveMessages = {
  DataFailure.network: 'Pas de connexion : les points ne sont pas enregistrés. Réessaie.',
  DataFailure.unknown: 'Un problème est survenu : les points ne sont pas enregistrés. Réessaie.',
};

/// Why a point could not be undone, as the web app's POINTS_UNDO_MESSAGES.
const undoMessages = {
  UndoFailure.network: "Pas de connexion : le point n'est pas annulé. Réessaie.",
  UndoFailure.unknown: "Un problème est survenu : le point n'est pas annulé. Réessaie.",
  UndoFailure.tooLate: 'Trop tard pour annuler ce point.',
};
