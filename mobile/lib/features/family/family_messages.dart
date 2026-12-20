import '../../data/family_repository.dart';

/// What the screens say when a family request fails, as on the web app.
String familyMessage(FamilyFailure failure) => switch (failure) {
  FamilyFailure.invalidCode => 'Le code fait 6 caractères, lettres et chiffres.',
  FamilyFailure.notFound => "Aucune famille avec ce code. Vérifie-le avec l'autre parent.",
  FamilyFailure.full => 'Cette famille a déjà deux parents.',
  FamilyFailure.alreadyInFamily => "Tu fais déjà partie d'une famille.",
  FamilyFailure.tooManyAttempts => "Trop d'essais. Réessaie dans une heure.",
  FamilyFailure.network => 'Pas de connexion. Vérifie le réseau et réessaie.',
  FamilyFailure.unknown => 'Un problème est survenu. Réessaie dans un instant.',
};
