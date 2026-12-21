import '../../data/children_repository.dart';
import '../../domain/child.dart';

// What the screens say when the children cannot be read or added, as the web app's messages.

const dataMessages = {
  DataFailure.network: 'Pas de connexion. Vérifie le réseau et réessaie.',
  DataFailure.unknown: 'Un problème est survenu. Réessaie dans un instant.',
};

final newChildMessages = {
  NewChildFailure.invalidFirstName: 'Écris le prénom ($firstNameMaxLength caractères au plus).',
  // The limit is set by the database (supabase/migrations, abuse_limits).
  NewChildFailure.tooManyChildren:
      "La famille a déjà 20 enfants : impossible d'en ajouter un autre.",
  NewChildFailure.network: dataMessages[DataFailure.network]!,
  NewChildFailure.unknown: dataMessages[DataFailure.unknown]!,
};
