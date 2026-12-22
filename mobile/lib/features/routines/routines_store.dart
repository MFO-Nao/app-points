import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../data/children_repository.dart' show DataFailure;
import '../../data/result.dart';
import '../../data/routines_repository.dart';
import '../../domain/routine.dart';

sealed class RoutinesState {
  const RoutinesState();
}

final class RoutinesLoading extends RoutinesState {
  const RoutinesLoading();
}

final class RoutinesFailed extends RoutinesState {
  const RoutinesFailed(this.failure);
  final DataFailure failure;
}

final class RoutinesReady extends RoutinesState {
  const RoutinesReady(this.routines, this.ticks);
  final List<Routine> routines;

  /// The gestures ticked on the last days, every routine together.
  final List<Tick> ticks;

  /// The routines of [childId], the earliest first.
  List<Routine> of(String childId) => [
    for (final routine in routines)
      if (routine.childId == childId) routine,
  ];
}

/// Changes often come in bursts: the routines are read once after the last one.
const routinesRefreshDelay = Duration(milliseconds: 300);

/// The family's routines and the gestures ticked, kept in step with the database, the changes made
/// here and the other parent's phone, as the web app's routinesStore. A gesture is ticked or
/// unticked on screen at once, and back as it was if it could not be saved.
class RoutinesStore extends ChangeNotifier {
  RoutinesStore(this._repository, this.familyId);

  final RoutinesRepository _repository;
  final String familyId;

  RoutinesState _state = const RoutinesLoading();
  void Function()? _stopWatching;
  AppLifecycleListener? _lifecycle;
  Timer? _timer;
  var _disposed = false;

  // Each read and each change made here gets a number: an answer is only shown if nothing happened
  // since its request left, so an older read never brings back a deleted routine.
  var _latest = 0;

  RoutinesState get state => _state;

  /// The routines of [childId], none until they are read.
  List<Routine> of(String childId) => switch (_state) {
    final RoutinesReady ready => ready.of(childId),
    _ => const [],
  };

  /// The gestures ticked, none until they are read.
  List<Tick> get ticks => switch (_state) {
    RoutinesReady(:final ticks) => ticks,
    _ => const [],
  };

  void _set(RoutinesState state) {
    if (_disposed) return;
    _state = state;
    notifyListeners();
  }

  /// Reads the routines, then follows the changes made elsewhere.
  void start() {
    unawaited(_read(silent: false));
    _stopWatching = _repository.watchRoutines(familyId, changed);
    _lifecycle = AppLifecycleListener(onResume: changed);
  }

  /// Reads the routines again, showing them as loading, after a failure.
  void retry() {
    _set(const RoutinesLoading());
    unawaited(_read(silent: false));
  }

  /// The routines may have changed: read them again, once a burst of changes is over.
  void changed() {
    _timer?.cancel();
    _timer = Timer(routinesRefreshDelay, () => unawaited(_read(silent: true)));
  }

  /// Reads the routines and the ticks; [silent] keeps them on screen if the read fails.
  Future<void> _read({required bool silent}) async {
    final request = ++_latest;
    final (routines, ticks) = await (_repository.listRoutines(), _repository.listTicks()).wait;
    if (request != _latest) return;
    switch ((routines, ticks)) {
      case (Ok(value: final routines), Ok(value: final ticks)):
        _set(RoutinesReady(routines, ticks));
      case (Failed(:final failure), _) || (_, Failed(:final failure)):
        // A background read that fails keeps the routines on screen: the next change tries again.
        if (!(silent && _state is RoutinesReady)) _set(RoutinesFailed(failure));
    }
  }

  /// Changes the routines or the ticks on screen, when they are there.
  void _update({
    List<Routine> Function(List<Routine> routines)? routines,
    List<Tick> Function(List<Tick> ticks)? ticks,
  }) {
    _latest++;
    if (_state case RoutinesReady(routines: final current, ticks: final ticked)) {
      _set(RoutinesReady(routines?.call(current) ?? current, ticks?.call(ticked) ?? ticked));
    }
  }

  List<Routine> Function(List<Routine>) _without(String id) =>
      (routines) => [
        for (final routine in routines)
          if (routine.id != id) routine,
      ];

  /// Adds a routine for [childId]; once saved, it is among the routines.
  Future<Result<Routine, SaveFailure>> add(String childId, RoutineDraft routine) async {
    final result = await _repository.addRoutine(childId, routine);
    if (result case Ok(value: final saved)) {
      // Realtime may have brought it already.
      _update(routines: (routines) => [..._without(saved.id)(routines), saved]);
    }
    return result;
  }

  /// Changes a routine; one deleted on the other phone leaves the routines.
  Future<Result<Routine, SaveFailure>> edit(String id, RoutineDraft routine) async {
    final result = await _repository.updateRoutine(id, routine);
    switch (result) {
      case Ok(value: final saved):
        final before = of(saved.childId).where((r) => r.id == id).firstOrNull;
        // Its gestures changed: the database forgets its boxes, and so does the screen at once.
        final changed = before != null && !_sameTasks(before.tasks, saved.tasks);
        _update(
          routines: (routines) => [for (final r in routines) r.id == id ? saved : r],
          ticks: changed
              ? (ticks) => [
                  for (final tick in ticks)
                    if (tick.routineId != id) tick,
                ]
              : null,
        );
      case Failed(failure: SaveFailure.gone):
        _update(routines: _without(id));
      case Failed():
        break;
    }
    return result;
  }

  static bool _sameTasks(List<String> a, List<String> b) =>
      a.length == b.length &&
      [for (var i = 0; i < a.length; i++) a[i] == b[i]].every((same) => same);

  /// Deletes a routine; once done, it has left the routines.
  Future<Result<void, DataFailure>> remove(String id) async {
    final result = await _repository.deleteRoutine(id);
    if (result is Ok) _update(routines: _without(id));
    return result;
  }

  List<Tick> Function(List<Tick>) _with(Tick tick) =>
      (ticks) => ticks.contains(tick) ? ticks : [...ticks, tick];

  List<Tick> Function(List<Tick>) _withoutTick(Tick tick) =>
      (ticks) => [
        for (final other in ticks)
          if (other != tick) other,
      ];

  /// Ticks a gesture at once, then saves it; if it could not be, it is unticked again. One gone on
  /// the other phone leads to a fresh read. The last gesture brings the routine's points.
  Future<Result<int?, TickFailure>> tick(Tick tick) async {
    _update(ticks: _with(tick));
    final result = await _repository.tick(tick);
    if (result case Failed(:final failure)) {
      _update(ticks: _withoutTick(tick));
      // The routine or the gesture changed on the other phone: show it as it is now.
      if (failure == TickFailure.gone) await _read(silent: true);
    }
    return result;
  }

  /// Unticks a gesture at once, then saves it; if it could not be, it is ticked again.
  Future<Result<void, UntickFailure>> untick(Tick tick) async {
    _update(ticks: _withoutTick(tick));
    final result = await _repository.untick(tick);
    if (result is Failed) _update(ticks: _with(tick));
    return result;
  }

  @override
  void dispose() {
    _disposed = true;
    _timer?.cancel();
    _stopWatching?.call();
    _lifecycle?.dispose();
    super.dispose();
  }
}
