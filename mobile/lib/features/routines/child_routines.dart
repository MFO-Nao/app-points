import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../data/result.dart';
import '../../data/routines_repository.dart';
import '../../domain/routine.dart';
import 'routines_messages.dart';
import 'routines_store.dart';

/// A little after a start or an end, so it has surely passed when the time is read.
const _afterChange = Duration(milliseconds: 50);

/// How long the stars of a routine just finished fly, before its points show in the total.
const routineFinishDuration = Duration(milliseconds: 1100);

/// A routine showing now, with the gestures ticked today.
typedef ShownRoutine = ({Routine routine, List<int> ticked});

/// A routine just finished, its stars flying; the total shown waits for them to land.
typedef RoutineFinish = ({String routineId, int points, int totalBefore});

/// A child's routines as « Maintenant » shows them, as the web app's useChildRoutines: each
/// appears at its start and goes at its end on the phone's clock, even while the screen stays open.
/// The last gesture ticked finishes the routine (US-46): its points come, with stars. Ticking says
/// when it could not be saved.
class ChildRoutines extends ChangeNotifier {
  ChildRoutines({
    required this.store,
    required this.childId,
    required DateTime Function() clock,
    required this.onEarned,
  }) : _clock = clock {
    _now = clock();
    store.addListener(_changed);
    // Timers stop while the app is in the background: catch up as soon as it is back.
    _lifecycle = AppLifecycleListener(onResume: _tick);
    _planChange();
  }

  final RoutinesStore store;
  final String childId;
  final DateTime Function() _clock;

  /// The points of a routine just finished, counted at once by the children's totals.
  final void Function(int points) onEarned;

  late DateTime _now;
  late final AppLifecycleListener _lifecycle;
  Timer? _change;
  Timer? _finishEnd;
  String? _chosen;
  RoutineFinish? _finish;
  ({String routineId, String text})? _failure;
  var _disposed = false;

  // Set at once: a quick double tap must not send the last gesture twice.
  final _sending = <String>{};

  /// The routine whose stars fly, while its points wait to show in the total.
  RoutineFinish? get finish => _finish;

  List<Routine> get _mine => store.of(childId);

  /// The routines showing now, the one ending first on top, with their gestures ticked today.
  List<ShownRoutine> get shown {
    final day = localDay(_now);
    return [
      for (final routine in showingRoutines(_mine, _now))
        (routine: routine, ticked: tickedIndexes(store.ticks, routine, day)),
    ];
  }

  /// The routines unfolded (US-50): the one chosen, or else the first unfinished, and every
  /// finished one.
  List<String> get unfolded => unfoldedRoutines([
    for (final (:routine, :ticked) in shown)
      (id: routine.id, finished: ticked.length == routine.tasks.length),
  ], _chosen);

  /// How many of the child's routines come back today, as the « ＋ » sheet tells it.
  int get today => routinesOfDay(_mine, _now).length;

  /// Why the last tick of [routineId] could not be saved, while it shows.
  String? errorOf(String routineId) => _failure?.routineId == routineId ? _failure?.text : null;

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  void _changed() {
    _planChange();
    _notify();
  }

  void _tick() {
    _now = _clock();
    _planChange();
    _notify();
  }

  /// Reads the time again right after the next start or end, or at midnight.
  void _planChange() {
    _change?.cancel();
    final now = _clock();
    final next = nextRoutineChange(_mine, now);
    if (next != null) _change = Timer(next.difference(now) + _afterChange, _tick);
  }

  /// Unfolds [id], folding the other unfinished ones.
  void unfold(String id) {
    _chosen = id;
    _notify();
  }

  /// Ticks or unticks a gesture; [totalBefore] is the total shown, held while the stars fly.
  Future<void> toggle(Routine routine, int taskIndex, int totalBefore) async {
    final day = localDay(_now);
    final ticked = tickedIndexes(store.ticks, routine, day);
    // Finished, a routine keeps its gestures ticked.
    if (ticked.length == routine.tasks.length) return;
    final key = '${routine.id}/$taskIndex';
    if (!_sending.add(key)) return;
    _failure = null;
    final Tick tick = (routineId: routine.id, day: day, taskIndex: taskIndex);
    final failure = ticked.contains(taskIndex)
        ? switch (await store.untick(tick)) {
            Ok() => null,
            Failed(failure: UntickFailure.done) => tickDone,
            Failed(failure: UntickFailure.network) => tickNetwork,
            Failed() => tickUnknown,
          }
        : switch (await store.tick(tick)) {
            Ok(value: final points?) => _finished(routine, points, totalBefore),
            Ok() => null,
            Failed(failure: TickFailure.gone) => tickGone,
            Failed(failure: TickFailure.network) => tickNetwork,
            Failed() => tickUnknown,
          };
    _sending.remove(key);
    if (failure != null) _failure = (routineId: routine.id, text: failure);
    _notify();
  }

  /// The last gesture: the routine is finished, and its points were given with it.
  Null _finished(Routine routine, int points, int totalBefore) {
    _finish = (routineId: routine.id, points: points, totalBefore: totalBefore);
    // Counted at once, so points Realtime brings meanwhile are not counted twice.
    onEarned(points);
    _finishEnd?.cancel();
    _finishEnd = Timer(routineFinishDuration, () {
      _finish = null;
      _notify();
    });
    return null;
  }

  @override
  void dispose() {
    _disposed = true;
    store.removeListener(_changed);
    _change?.cancel();
    _finishEnd?.cancel();
    _lifecycle.dispose();
    super.dispose();
  }
}
