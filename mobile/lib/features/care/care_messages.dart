import '../../data/meals_repository.dart';
import '../../domain/points_text.dart';

// What the care says, as the web app's careMessages.ts.

/// Why the creature could not eat: no meal was recorded, so the child can try again.
const feedMessages = {
  FeedFailure.network: "Pas de connexion : ta créature n'a pas mangé. Réessaie.",
  FeedFailure.unknown: "Un problème est survenu : ta créature n'a pas mangé. Réessaie.",
  FeedFailure.full: "J'ai le ventre plein !",
  FeedFailure.gone: "Cet enfant n'est plus dans ta famille.",
};

/// What the full creature says under « Nourrir ».
final fullHint = feedMessages[FeedFailure.full]!;

/// What VoiceOver reads once the creature has eaten, with the points it brought.
String ateText(String firstName, int points) =>
    'Miam ! $firstName a bien mangé. +${pointsText(points)}.';

/// Why a poop could not be cleaned: it is still there, so the child can try again.
const cleanMessages = {
  CleanFailure.network: "Pas de connexion : le caca n'est pas nettoyé. Réessaie.",
  CleanFailure.unknown: "Un problème est survenu : le caca n'est pas nettoyé. Réessaie.",
};

/// What VoiceOver reads once a poop is cleaned.
String cleanedText(String firstName, int points) =>
    'Tout propre ! $firstName est content. +${pointsText(points)}.';

/// Why the creature could not go to bed, or wake up: it is back as it was.
String sleepMessage({required bool network, required bool bed}) => network
    ? (bed
          ? "Pas de connexion : ta créature ne s'est pas couchée. Réessaie."
          : "Pas de connexion : ta créature ne s'est pas réveillée. Réessaie.")
    : (bed
          ? "Un problème est survenu : ta créature ne s'est pas couchée. Réessaie."
          : "Un problème est survenu : ta créature ne s'est pas réveillée. Réessaie.");

/// What VoiceOver reads once the creature has gone to bed, or woken up.
String sleepText(String firstName, {required bool asleep}) =>
    asleep ? 'Bonne nuit ! $firstName dort.' : 'Bonjour ! $firstName se réveille.';
