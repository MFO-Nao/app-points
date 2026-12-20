import '../../data/auth_repository.dart';

/// What the screen says when signing in fails, as on the web app; nothing when the parent closed
/// the Google window.
String? authMessage(AuthFailure failure) => switch (failure) {
  AuthFailure.invalidEmail => 'Cette adresse e-mail ne semble pas valide.',
  AuthFailure.invalidCode => 'Ce code est faux ou a expiré. Vérifie-le ou demande un nouveau code.',
  AuthFailure.rateLimited =>
    "Trop de demandes d'affilée. Attends quelques minutes avant de réessayer.",
  AuthFailure.canceled => null,
  AuthFailure.alreadyLinked => 'Ce compte Google ouvre déjà un autre compte Éclo.',
  AuthFailure.network => 'Pas de connexion. Vérifie le réseau et réessaie.',
  AuthFailure.unknown => 'Un problème est survenu. Réessaie dans un instant.',
};

/// The notice once a code is on its way.
String codeSentText(String email) => 'Un code à 6 chiffres a été envoyé à ${email.trim()}.';
