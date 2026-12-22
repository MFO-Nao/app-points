import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/result.dart';
import 'package:eclo/data/routines_repository.dart';
import 'package:eclo/domain/routine.dart';

import 'fake_children.dart';

/// The family's routines without network, with the database's rules: at most three a child, the
/// boxes of today reset when the gestures change, the points given with the last gesture once a
/// day, a finished routine's boxes kept. [otherPhone] tells the watchers, as Realtime would.
class FakeRoutinesRepository implements RoutinesRepository {
  FakeRoutinesRepository(this.children, {List<Routine>? routines, List<Tick>? ticks})
    : routines = routines ?? [],
      ticks = ticks ?? [];

  final FakeChildrenRepository children;
  final List<Routine> routines;
  final List<Tick> ticks;

  /// The routines whose points were given, as « routineId/day ».
  final finished = <String>{};

  DataFailure? nextRead;
  SaveFailure? nextSave;
  DataFailure? nextDelete;
  TickFailure? nextTick;
  UntickFailure? nextUntick;

  /// The database forgets a routine's boxes when its gestures change; false to see the screen do it.
  var forgetTicks = true;

  /// Held until completed, to see a request on its way.
  Completer<void>? hold;

  var reads = 0;
  var tickCalls = 0;
  final watchers = <void Function()>[];
  var stopped = 0;
  var _ids = 0;

  /// A routine for [childId], as the other phone or a test sets it.
  Routine add(
    String childId, {
    String name = 'Routine du soir',
    String icon = 'moon',
    List<String> tasks = const ['Se laver les dents', 'Mettre le pyjama', 'Lire une histoire'],
    int points = 10,
    int days = everyDay,
    int startsMinutes = defaultRoutineStartMinutes,
    int endsMinutes = defaultRoutineEndMinutes,
  }) {
    final routine = Routine(
      id: 'routine-${++_ids}',
      childId: childId,
      name: name,
      icon: icon,
      tasks: tasks,
      points: points,
      days: days,
      startsMinutes: startsMinutes,
      endsMinutes: endsMinutes,
    );
    routines.add(routine);
    return routine;
  }

  @override
  Future<Result<List<Routine>, DataFailure>> listRoutines() async {
    reads++;
    await hold?.future;
    final failure = nextRead;
    nextRead = null;
    return failure != null ? Failed(failure) : Ok(List.of(routines));
  }

  @override
  Future<Result<List<Tick>, DataFailure>> listTicks() async => Ok(List.of(ticks));

  Routine _saved(String id, String childId, RoutineDraft draft) => Routine(
    id: id,
    childId: childId,
    name: normalizeText(draft.name),
    icon: draft.icon,
    tasks: [for (final task in draft.tasks) normalizeText(task)],
    points: draft.points,
    days: draft.days,
    startsMinutes: draft.startsMinutes,
    endsMinutes: draft.endsMinutes,
  );

  SaveFailure? _failure() {
    final failure = nextSave;
    nextSave = null;
    return failure;
  }

  @override
  Future<Result<Routine, SaveFailure>> addRoutine(String childId, RoutineDraft routine) async {
    await hold?.future;
    if (_failure() case final failure?) return Failed(failure);
    if (routines.where((r) => r.childId == childId).length >= maxRoutines) {
      return const Failed(SaveFailure.tooMany);
    }
    final saved = _saved('routine-${++_ids}', childId, routine);
    routines.add(saved);
    return Ok(saved);
  }

  @override
  Future<Result<Routine, SaveFailure>> updateRoutine(String id, RoutineDraft routine) async {
    await hold?.future;
    if (_failure() case final failure?) return Failed(failure);
    final index = routines.indexWhere((r) => r.id == id);
    if (index < 0) return const Failed(SaveFailure.gone);
    final before = routines[index];
    final saved = _saved(id, before.childId, routine);
    routines[index] = saved;
    // Gestures changed: the boxes start afresh.
    if (forgetTicks && before.tasks.join('\n') != saved.tasks.join('\n')) {
      ticks.removeWhere((tick) => tick.routineId == id);
    }
    return Ok(saved);
  }

  @override
  Future<Result<void, DataFailure>> deleteRoutine(String id) async {
    await hold?.future;
    final failure = nextDelete;
    nextDelete = null;
    if (failure != null) return Failed(failure);
    routines.removeWhere((r) => r.id == id);
    ticks.removeWhere((tick) => tick.routineId == id);
    return const Ok(null);
  }

  @override
  Future<Result<int?, TickFailure>> tick(Tick tick) async {
    tickCalls++;
    await hold?.future;
    final failure = nextTick;
    nextTick = null;
    if (failure != null) return Failed(failure);
    final routine = routines.where((r) => r.id == tick.routineId).firstOrNull;
    if (routine == null || tick.taskIndex >= routine.tasks.length) {
      return const Failed(TickFailure.gone);
    }
    if (!ticks.contains(tick)) ticks.add(tick);
    final key = '${routine.id}/${tick.day}';
    if (tickedIndexes(ticks, routine, tick.day).length < routine.tasks.length ||
        !finished.add(key)) {
      return const Ok(null);
    }
    children.totals[routine.childId] = (children.totals[routine.childId] ?? 0) + routine.points;
    return Ok(routine.points);
  }

  @override
  Future<Result<void, UntickFailure>> untick(Tick tick) async {
    await hold?.future;
    final failure = nextUntick;
    nextUntick = null;
    if (failure != null) return Failed(failure);
    if (finished.contains('${tick.routineId}/${tick.day}')) {
      return const Failed(UntickFailure.done);
    }
    ticks.remove(tick);
    return const Ok(null);
  }

  @override
  void Function() watchRoutines(String familyId, void Function() onChange) {
    watchers.add(onChange);
    return () {
      watchers.remove(onChange);
      stopped++;
    };
  }

  /// The other parent changed the routines: the watchers hear of it.
  void otherPhone() {
    for (final watcher in List.of(watchers)) {
      watcher();
    }
  }
}
