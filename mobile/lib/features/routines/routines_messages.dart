import '../../data/children_repository.dart' show DataFailure;
import '../../data/routines_repository.dart';
import '../children/children_messages.dart' show dataMessages;

// What the routines say, as the web app's routinesMessages.ts.

/// What the sheet says when a routine could not be saved.
String saveMessage(SaveFailure failure, String firstName, int max) => switch (failure) {
  SaveFailure.tooMany => '$firstName a déjà $max routines : c\'est le maximum.',
  SaveFailure.gone => "Cette routine a été supprimée sur l'autre téléphone.",
  SaveFailure.network => "La routine n'a pas été enregistrée. ${dataMessages[DataFailure.network]}",
  SaveFailure.unknown => "La routine n'a pas été enregistrée. ${dataMessages[DataFailure.unknown]}",
};

/// What the sheet says when a routine could not be deleted.
String deleteMessage(DataFailure failure) =>
    "La routine n'a pas été supprimée. ${dataMessages[failure]}";

/// What the card says when a tick could not be saved.
const tickGone = "Cette routine a changé sur l'autre téléphone.";
const tickNetwork = "La case n'a pas pu être enregistrée. Vérifie le réseau et réessaie.";
const tickUnknown = "La case n'a pas pu être enregistrée. Réessaie dans un instant.";
const tickDone = "Cette routine est terminée pour aujourd'hui : ses cases restent cochées.";
