import '../../data/children_repository.dart' show DataFailure;

/// Why points could not be given, as the web app's POINTS_GIVE_MESSAGES: nothing was recorded, so
/// the parent can simply try again.
const giveMessages = {
  DataFailure.network: 'Pas de connexion : les points ne sont pas enregistrés. Réessaie.',
  DataFailure.unknown: 'Un problème est survenu : les points ne sont pas enregistrés. Réessaie.',
};
