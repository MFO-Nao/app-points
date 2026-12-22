import 'gift.dart';
import 'points_text.dart';

// The rules of a routine, as src/domain/routine.ts (ADR 0032), checked before any network call:
// its name, its things to do, its days and its times. Days are a set of bits, Monday first (bit 0)
// to Sunday (bit 6); times are minutes from midnight, on the phone's clock.

const routineNameMaxLength = 30;
const routineTaskMaxLength = 40;

/// Every day of the week.
const everyDay = 127;

/// Times offered, every quarter of an hour.
const timeStepMinutes = 15;

/// The days of the week, Monday first: their letter and their name.
const weekDays = [
  (short: 'L', label: 'lundi'),
  (short: 'M', label: 'mardi'),
  (short: 'M', label: 'mercredi'),
  (short: 'J', label: 'jeudi'),
  (short: 'V', label: 'vendredi'),
  (short: 'S', label: 'samedi'),
  (short: 'D', label: 'dimanche'),
];

/// Trims and collapses inner spaces, as for the reason of a gift.
String normalizeText(String input) => normalizeReason(input);

bool _lengthBetween(String input, int max) {
  final length = normalizeText(input).runes.length;
  return length >= 1 && length <= max;
}

/// 1 to 30 characters once normalized.
bool isRoutineName(String input) => _lengthBetween(input, routineNameMaxLength);

/// 1 to 40 characters once normalized.
bool isRoutineTask(String input) => _lengthBetween(input, routineTaskMaxLength);

/// 1 to [max] things to do, each one valid.
bool areRoutineTasks(List<String> tasks, int max) =>
    tasks.isNotEmpty && tasks.length <= max && tasks.every(isRoutineTask);

/// At least one day, and no bit beyond Sunday.
bool isDays(int days) => days >= 1 && days <= everyDay;

/// Adds or removes a day (0 for Monday).
int toggleDay(int days, int day) => days ^ (1 << day);

bool hasDay(int days, int day) => days & (1 << day) != 0;

/// The day of [date] on the phone's clock, Monday first (0) to Sunday (6).
int weekDayOf(DateTime date) => date.weekday - 1;

/// A start and an end on the same day, on the quarter hour, the end after the start.
bool isWindow(int start, int end) {
  bool onStep(int minutes) => minutes >= 0 && minutes < 1440 && minutes % timeStepMinutes == 0;
  return onStep(start) && onStep(end) && end > start;
}

/// « 19 h », « 8 h 15 ».
String timeLabel(int minutes) {
  final hours = minutes ~/ 60;
  final rest = minutes % 60;
  return rest == 0 ? '$hours h' : '$hours h ${'$rest'.padLeft(2, '0')}';
}

/// Every time offered, from 0:00 to 23:45.
List<int> timeChoices() => [for (var i = 0; i < 1440 ~/ timeStepMinutes; i++) i * timeStepMinutes];

String _capitalized(String text) => text[0].toUpperCase() + text.substring(1);

/// The days, said simply: « Tous les jours », « Du lundi au vendredi », « Le samedi et le
/// dimanche », « Le mercredi », « Lundi, mercredi et vendredi ».
String daysLabel(int days) {
  if (days == everyDay) return 'Tous les jours';
  final chosen = [
    for (var day = 0; day < weekDays.length; day++)
      if (hasDay(days, day)) day,
  ];
  // A run of at least three days in a row reads as a span.
  final first = chosen.first, last = chosen.last;
  if (chosen.length >= 3 && last - first + 1 == chosen.length) {
    return 'Du ${weekDays[first].label} au ${weekDays[last].label}';
  }
  final labels = [for (final day in chosen) weekDays[day].label];
  return switch (labels) {
    [final one] => 'Le $one',
    [final one, final two] => 'Le $one et le $two',
    _ => _capitalized('${labels.sublist(0, labels.length - 1).join(', ')} et ${labels.last}'),
  };
}

/// « 4 gestes », « 1 geste ».
String gesturesText(int count) => '$count ${count < 2 ? 'geste' : 'gestes'}';

/// When a routine comes back and shows.
abstract interface class RoutineTiming {
  int get days;
  int get startsMinutes;
  int get endsMinutes;
}

/// What a routine is made of, for its summary.
abstract interface class RoutineShape implements RoutineTiming {
  String get id;
  List<String> get tasks;
  int get points;
}

/// A routine in one line: « Tous les jours · 19 h – 21 h · 4 gestes · 10 points ».
String routineSummary(RoutineShape routine) => [
  daysLabel(routine.days),
  '${timeLabel(routine.startsMinutes)} – ${timeLabel(routine.endsMinutes)}',
  gesturesText(routine.tasks.length),
  pointsText(routine.points),
].join(' · ');

/// The day of [date] on the phone's clock, as the database keeps it: « 2026-12-18 ».
String localDay(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-${'${date.month}'.padLeft(2, '0')}-'
    '${'${date.day}'.padLeft(2, '0')}';

/// Minutes since midnight on the phone's clock.
int minutesOf(DateTime date) => date.hour * 60 + date.minute;

/// True on a day the routine comes back, from its start until just before its end.
bool isShowing(RoutineTiming routine, DateTime now) {
  final minutes = minutesOf(now);
  return hasDay(routine.days, weekDayOf(now)) &&
      minutes >= routine.startsMinutes &&
      minutes < routine.endsMinutes;
}

/// The routines showing now, the one ending first on top.
List<T> showingRoutines<T extends RoutineTiming>(List<T> routines, DateTime now) =>
    routines.where((routine) => isShowing(routine, now)).toList()
      ..sort((a, b) => a.endsMinutes.compareTo(b.endsMinutes));

/// When the routines on screen next change: a start or an end later today, otherwise midnight,
/// when another day may bring others. Null without routines.
DateTime? nextRoutineChange(List<RoutineTiming> routines, DateTime now) {
  if (routines.isEmpty) return null;
  final minutes = minutesOf(now);
  final today = weekDayOf(now);
  final later = [
    for (final routine in routines)
      if (hasDay(routine.days, today))
        for (final time in [routine.startsMinutes, routine.endsMinutes])
          if (time > minutes) time,
  ];
  if (later.isEmpty) return DateTime(now.year, now.month, now.day + 1);
  final next = later.reduce((a, b) => a < b ? a : b);
  return DateTime(now.year, now.month, now.day, next ~/ 60, next % 60);
}

/// « jusqu'à 21 h ».
String untilText(int endsMinutes) => "jusqu'à ${timeLabel(endsMinutes)}";

/// The routines that come back on the day of [date], on the phone's clock.
List<T> routinesOfDay<T extends RoutineTiming>(List<T> routines, DateTime date) => [
  for (final routine in routines)
    if (hasDay(routine.days, weekDayOf(date))) routine,
];

/// How many routines come back today, as the « ＋ » sheet tells it: « 2 aujourd'hui ».
String todayRoutinesText(int count) => count == 0 ? "Aucune aujourd'hui" : "$count aujourd'hui";

/// « 2 gestes faits sur 4 », as VoiceOver tells the progress.
String doneText(int done, int total) =>
    '$done ${done < 2 ? 'geste fait' : 'gestes faits'} sur $total';

/// What a finished routine says until its end: « Bravo Léa ! Routine du soir terminée · +10
/// points ».
String finishedText(String firstName, String name, int points) =>
    'Bravo $firstName ! $name terminée · +${pointsText(points)}';

/// A gesture ticked on a day, as the database keeps it.
typedef Tick = ({String routineId, String day, int taskIndex});

/// The gestures of [routine] ticked on [day], in order; ticks of gestures it lost are ignored.
List<int> tickedIndexes(List<Tick> ticks, RoutineShape routine, String day) => {
  for (final tick in ticks)
    if (tick.routineId == routine.id && tick.day == day && tick.taskIndex < routine.tasks.length)
      tick.taskIndex,
}.toList()..sort();

/// « Routine : 2/4 », on the home screen.
String routineProgressText(int done, int total) => 'Routine : $done/$total';

/// The routines unfolded in « Maintenant », in their order: the one chosen, or else the first
/// unfinished, and every finished one, which keeps its « Bravo » until its end.
List<String> unfoldedRoutines(List<({String id, bool finished})> routines, String? chosen) {
  final open =
      routines.where((routine) => routine.id == chosen && !routine.finished).firstOrNull ??
      routines.where((routine) => !routine.finished).firstOrNull;
  return [
    for (final routine in routines)
      if (routine.finished || routine == open) routine.id,
  ];
}
