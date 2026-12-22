import 'package:eclo/domain/routine.dart';
import 'package:flutter_test/flutter_test.dart';

class Timing implements RoutineShape {
  const Timing({
    this.id = 'r',
    this.days = everyDay,
    this.startsMinutes = 1140,
    this.endsMinutes = 1260,
    this.tasks = const ['a', 'b', 'c'],
    this.points = 10,
  });
  @override
  final String id;
  @override
  final int days;
  @override
  final int startsMinutes;
  @override
  final int endsMinutes;
  @override
  final List<String> tasks;
  @override
  final int points;
}

/// Wednesday 16 December 2026, at [hour]:[minute] on the phone's clock.
DateTime wednesday(int hour, [int minute = 0]) => DateTime(2026, 12, 16, hour, minute);

void main() {
  test('names and gestures: 1 to their length once normalized', () {
    expect(isRoutineName('  Routine   du soir '), isTrue);
    expect(isRoutineName('   '), isFalse);
    expect(isRoutineName('é' * routineNameMaxLength), isTrue);
    expect(isRoutineName('é' * (routineNameMaxLength + 1)), isFalse);
    expect(isRoutineTask('👍' * routineTaskMaxLength), isTrue);
    expect(isRoutineTask('a' * (routineTaskMaxLength + 1)), isFalse);
    expect(normalizeText('  se  laver '), 'se laver');
    expect(areRoutineTasks(['a', 'b'], 2), isTrue);
    expect(areRoutineTasks(['a', 'b', 'c'], 2), isFalse);
    expect(areRoutineTasks([], 2), isFalse);
    expect(areRoutineTasks(['a', ' '], 2), isFalse);
  });

  test('days: at least one, none past Sunday; toggled and read Monday first', () {
    expect(isDays(0), isFalse);
    expect(isDays(1), isTrue);
    expect(isDays(everyDay), isTrue);
    expect(isDays(everyDay + 1), isFalse);
    final noMonday = toggleDay(everyDay, 0);
    expect(hasDay(noMonday, 0), isFalse);
    expect(hasDay(noMonday, 6), isTrue);
    expect(toggleDay(noMonday, 0), everyDay);
    expect(weekDayOf(DateTime(2026, 12, 14)), 0);
    expect(weekDayOf(DateTime(2026, 12, 20)), 6);
  });

  test('times: on the quarter hour, the same day, the end after the start', () {
    expect(isWindow(1140, 1260), isTrue);
    expect(isWindow(1260, 1140), isFalse);
    expect(isWindow(1140, 1140), isFalse);
    expect(isWindow(1141, 1260), isFalse);
    expect(isWindow(-15, 60), isFalse);
    expect(isWindow(0, 1440), isFalse);
    expect(timeLabel(1140), '19 h');
    expect(timeLabel(495), '8 h 15');
    expect(timeLabel(5), '0 h 05');
    final choices = timeChoices();
    expect(choices.first, 0);
    expect(choices.last, 1425);
    expect(choices, hasLength(96));
  });

  test('days said simply', () {
    expect(daysLabel(everyDay), 'Tous les jours');
    expect(daysLabel(0x1f), 'Du lundi au vendredi');
    expect(daysLabel(0x60), 'Le samedi et le dimanche');
    expect(daysLabel(1 << 2), 'Le mercredi');
    expect(daysLabel(1 | 4 | 16), 'Lundi, mercredi et vendredi');
    expect(daysLabel(1 | 2 | 8), 'Lundi, mardi et jeudi');
  });

  test('a routine in one line, and its texts', () {
    expect(routineSummary(const Timing()), 'Tous les jours · 19 h – 21 h · 3 gestes · 10 points');
    expect(gesturesText(1), '1 geste');
    expect(untilText(1260), "jusqu'à 21 h");
    expect(todayRoutinesText(0), "Aucune aujourd'hui");
    expect(todayRoutinesText(2), "2 aujourd'hui");
    expect(doneText(1, 3), '1 geste fait sur 3');
    expect(doneText(2, 3), '2 gestes faits sur 3');
    expect(
      finishedText('Léa', 'Routine du soir', 10),
      'Bravo Léa ! Routine du soir terminée · +10 points',
    );
    expect(routineProgressText(2, 4), 'Routine : 2/4');
  });

  test('the day and the minutes on the phone\'s clock', () {
    expect(localDay(DateTime(2026, 1, 5, 23, 59)), '2026-01-05');
    expect(minutesOf(wednesday(19, 30)), 1170);
  });

  test('shows on its days, from its start until just before its end', () {
    const routine = Timing();
    expect(isShowing(routine, wednesday(18, 59)), isFalse);
    expect(isShowing(routine, wednesday(19)), isTrue);
    expect(isShowing(routine, wednesday(20, 59)), isTrue);
    expect(isShowing(routine, wednesday(21)), isFalse);
    expect(isShowing(Timing(days: toggleDay(everyDay, 2)), wednesday(20)), isFalse);
  });

  test('the routines showing now, the one ending first on top', () {
    const late = Timing(id: 'late', endsMinutes: 1320);
    const soon = Timing(id: 'soon', endsMinutes: 1230);
    const morning = Timing(id: 'morning', startsMinutes: 420, endsMinutes: 480);
    expect(showingRoutines([late, soon, morning], wednesday(20)), [soon, late]);
    expect(routinesOfDay([late, Timing(days: 1)], wednesday(8)), [late]);
  });

  test('the next change: a start or an end later today, else midnight, none without routines', () {
    expect(nextRoutineChange([], wednesday(8)), isNull);
    const routine = Timing();
    expect(nextRoutineChange([routine], wednesday(8)), wednesday(19));
    expect(nextRoutineChange([routine], wednesday(19)), wednesday(21));
    expect(nextRoutineChange([routine], wednesday(21)), DateTime(2026, 12, 17));
    expect(nextRoutineChange([Timing(days: 1)], wednesday(8)), DateTime(2026, 12, 17));
  });

  test('the gestures ticked on a day, in order, without those the routine lost', () {
    const routine = Timing(id: 'r', tasks: ['a', 'b']);
    final ticks = <Tick>[
      (routineId: 'r', day: '2026-12-16', taskIndex: 1),
      (routineId: 'r', day: '2026-12-16', taskIndex: 0),
      (routineId: 'r', day: '2026-12-16', taskIndex: 1),
      (routineId: 'r', day: '2026-12-16', taskIndex: 5),
      (routineId: 'r', day: '2026-12-15', taskIndex: 0),
      (routineId: 'other', day: '2026-12-16', taskIndex: 0),
    ];
    expect(tickedIndexes(ticks, routine, '2026-12-16'), [0, 1]);
  });

  test('unfolded: the one chosen or the first unfinished, and every finished one', () {
    final routines = [
      (id: 'a', finished: true),
      (id: 'b', finished: false),
      (id: 'c', finished: false),
    ];
    expect(unfoldedRoutines(routines, null), ['a', 'b']);
    expect(unfoldedRoutines(routines, 'c'), ['a', 'c']);
    // A finished one chosen leaves the first unfinished open.
    expect(unfoldedRoutines(routines, 'a'), ['a', 'b']);
    expect(unfoldedRoutines([(id: 'a', finished: true)], null), ['a']);
  });
}
