import '../../data/auth_repository.dart';

/// What the screen says when signing in fails, as on the web app; nothing when the parent closed
/// the window of Apple or Google.
String? authMessage(AuthFailure failure) => switch (failure) {
  AuthFailure.invalidEmail => 'Cette adresse e-mail ne semble pas valide.',
  AuthFailure.invalidCode => 'Ce code est faux ou a expiré. Vérifie-le ou demande un nouveau code.',
  AuthFailure.rateLimited =>
    "Trop de demandes d'affilée. Attends quelques minutes avant de réessayer.",
  AuthFailure.canceled => null,
  AuthFailure.alreadyLinked => 'Ce compte ouvre déjà un autre compte Éclo.',
  AuthFailure.network => 'Pas de connexion. Vérifie le réseau et réessaie.',
  AuthFailure.unknown => 'Un problème est survenu. Réessaie dans un instant.',
};

/// Once their account is deleted, how the parent withdraws Éclo from their Apple account themself.
const appleLeftText =
    "Éclo reste dans la liste de ton compte Apple. Pour l'enlever, sur ton iPhone : Réglages, ton "
    'nom, « Se connecter avec Apple ».';

/// The notice once a code is on its way.
String codeSentText(String email) => 'Un code à 6 chiffres a été envoyé à ${email.trim()}.';
