import '../config/game.dart';

// What a child's history says about each point, as src/features/history/historyLabels.ts: why it
// was given, when, and by whom, never by an e-mail address (ADR 0011).

/// The category of the points a mission gave: their reason is the mission's text.
const missionCategory = 'mission';

/// The category of the points a finished routine gave: their reason is its name.
const routineCategory = 'routine';

/// The categories of the points a care gave, and what the history says. They are never undone:
/// the meal or the poop would not come back.
const careLabels = {'meal': 'A mangé', 'poop': 'A nettoyé un caca'};

/// Whether points of [categoryId] can be undone: given by hand or for a mission, not for a care.
bool isUndoableKind(String categoryId) => !careLabels.containsKey(categoryId);

/// Why the points were given: what the parent wrote, the mission done (« Mission : lire »), the
/// routine finished (« Routine : routine du soir ») or, for points given before parents wrote a
/// reason, the label of the category (« Autre » when this version of the game does not know it).
String reasonLabel(String? reason, String categoryId) {
  if (reason != null && categoryId == missionCategory) return 'Mission : ${_lowerFirst(reason)}';
  if (reason != null && categoryId == routineCategory) return 'Routine : ${_lowerFirst(reason)}';
  if (reason == null && careLabels.containsKey(categoryId)) return careLabels[categoryId]!;
  if (reason != null) return reason;
  for (final category in pastCategories) {
    if (category.id == categoryId) return category.label;
  }
  return 'Autre';
}

String _lowerFirst(String text) =>
    text.isEmpty ? text : '${text.substring(0, 1).toLowerCase()}${text.substring(1)}';

/// Who gave a point, as the history tells it.
enum Giver { me, other, unknown }

/// « Toi », « L'autre parent » or « Un parent ».
const giverLabels = {Giver.me: 'Toi', Giver.other: "L'autre parent", Giver.unknown: 'Un parent'};

const _weekdays = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
const _months = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

String _twoDigits(int value) => value.toString().padLeft(2, '0');

/// « Aujourd'hui 14:32 », « Hier 09:10 », then « lun. 7 déc. 18:00 », in the phone's time zone.
String givenAtLabel(DateTime givenAt, DateTime now) {
  final at = givenAt.toLocal();
  final today = now.toLocal();
  // Calendar days apart, whatever the clock change in between.
  final days = DateTime.utc(
    today.year,
    today.month,
    today.day,
  ).difference(DateTime.utc(at.year, at.month, at.day)).inDays;
  final prefix = switch (days) {
    0 => "Aujourd'hui",
    1 => 'Hier',
    _ => '${_weekdays[at.weekday - 1]} ${at.day} ${_months[at.month - 1]}',
  };
  return '$prefix ${_twoDigits(at.hour)}:${_twoDigits(at.minute)}';
}
