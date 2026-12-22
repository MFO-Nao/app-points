import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../config/game.dart';
import '../../data/missions_repository.dart';
import '../../data/result.dart';
import '../../domain/mission.dart';
import '../history/clock.dart' show nowTick;
import 'missions_messages.dart';
import 'missions_store.dart';

/// A little after an end, so the end has surely passed when the time is read.
const _afterEnd = Duration(milliseconds: 50);

/// How long a mission just done bursts in its bubble, before its points show in the total.
const burstDuration = Duration(milliseconds: 900);

/// A mission just done, bursting in its bubble; the total shown waits for the burst to end.
typedef Burst = ({Mission mission, int totalBefore});

/// A child's missions as their creature shows them, as the web app's useChildMissions: the one in
/// the bubble (the next to end, unless the parent chose another; it stays there when its time is
/// over), the others, and what launching, completing, relaunching, closing or withdrawing one
/// needs. The time is read again every few seconds and right after the next end, so every phone
/// shows a mission over at the same moment.
class ChildMissions extends ChangeNotifier {
  ChildMissions({
    required this.store,
    required this.childId,
    required DateTime Function() clock,
    required this.onEarned,
  }) : _clock = clock {
    _now = clock();
    store.addListener(_changed);
    _ticker = Timer.periodic(nowTick, (_) => _tick());
    // Timers stop while the app is in the background: catch up as soon as it is back.
    _lifecycle = AppLifecycleListener(onResume: _tick);
    _planEnd();
  }

  final MissionsStore store;
  final String childId;
  final DateTime Function() _clock;

  /// The points of a mission just done, counted at once by the children's totals.
  final void Function(int points) onEarned;

  late DateTime _now;
  late final Timer _ticker;
  late final AppLifecycleListener _lifecycle;
  Timer? _end;
  Timer? _burstEnd;
  String? _chosen;
  Burst? _burst;
  var _busy = false;
  var _launching = false;
  var _disposed = false;

  ({String id, String text})? _completeError;
  ({String id, String text})? _relaunchError;
  String? _withdrawError;

  /// The time the missions are read at.
  DateTime get now => _now;

  /// The mission bursting in the bubble, while its points wait to show in the total.
  Burst? get burst => _burst;

  /// The mission in the bubble is being saved as done, relaunched, closed or withdrawn.
  bool get busy => _busy;

  List<Mission> get _all => switch (store.state) {
    final MissionsReady ready => ready.of(childId),
    _ => const [],
  };

  /// Those running, the one ending first first, then those over and not yet closed.
  List<Mission> get visible => visibleMissions(_all, _now);

  /// How many run: they count towards the most a child can have.
  int get running => runningMissions(_all, _now).length;

  /// The mission in the bubble: the one the parent chose, else the next to end; a mission over
  /// takes it only when none is running. A mission just done stays there while it bursts.
  Mission? get shown {
    final visible = this.visible;
    return _burst?.mission ??
        visible.where((m) => m.id == _chosen).firstOrNull ??
        visible.firstOrNull;
  }

  /// The other missions, a line each under the first card of « Maintenant ».
  List<Mission> get others {
    final shown = this.shown;
    return [
      for (final mission in visible)
        if (mission.id != shown?.id) mission,
    ];
  }

  /// Whether the missions are read, and the child has room for one more running.
  bool get canLaunch =>
      store.state is MissionsReady && canLaunchMission(running, maxRunningMissions);

  /// Why the mission in the bubble could not be done, relaunched, closed or withdrawn.
  String? get error {
    final id = shown?.id;
    return _withdrawError ??
        (_completeError?.id == id ? _completeError?.text : null) ??
        (_relaunchError?.id == id ? _relaunchError?.text : null);
  }

  /// Why a mission that has left the bubble (done elsewhere, over, withdrawn) gave no point.
  String? get notice {
    final failed = _completeError;
    if (failed == null || visible.any((m) => m.id == failed.id)) return null;
    return failed.text;
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  void _changed() {
    _planEnd();
    _notify();
  }

  void _tick() {
    _now = _clock();
    _planEnd();
    _notify();
  }

  /// Reads the time again right after the next end, so the mission is over on screen when it is in
  /// the database.
  void _planEnd() {
    _end?.cancel();
    final next = nextEnd(_all, _clock());
    if (next != null) _end = Timer(next.difference(_clock()) + _afterEnd, _tick);
  }

  /// Shows [id] in the bubble.
  void show(String id) {
    // While a mission is being saved, it stays in the bubble, where its answer shows.
    if (_burst != null || _busy) return;
    _chosen = id;
    _withdrawError = null;
    _completeError = null;
    _relaunchError = null;
    _notify();
  }

  /// Launches [mission]; returns why it could not be, or null once saved (it goes in the bubble).
  Future<String?> launch(NewMission mission) async {
    // The sheet sends once; were it asked twice, it would say so rather than close.
    if (_launching) return launchMessages[LaunchFailure.unknown];
    // The other parent may have launched one while the sheet was open.
    if (!canLaunchMission(running, maxRunningMissions)) {
      return launchMessages[LaunchFailure.tooMany];
    }
    // Launching has its own wait: the card's buttons stay as they are meanwhile.
    _launching = true;
    final result = await store.launch(childId, mission);
    _launching = false;
    // Shown in the bubble, unless the one there is still being saved or tells why it was not:
    // its answer shows there.
    if (result case Ok(value: final saved) when !_busy && _burst == null && error == null) {
      _chosen = saved.id;
    }
    _notify();
    return switch (result) {
      Ok() => null,
      Failed(:final failure) => launchMessages[failure],
    };
  }

  /// The child did the mission in the bubble: its points are given, and it bursts while the total
  /// shown stays at [totalBefore].
  Future<void> complete(int totalBefore) async {
    final mission = shown;
    if (mission == null || _busy || _burst != null) return;
    _busy = true;
    _completeError = null;
    _withdrawError = null;
    _notify();
    final result = await store.complete(mission.id);
    _busy = false;
    switch (result) {
      case Ok(value: final points):
        _burst = (mission: mission, totalBefore: totalBefore);
        // Counted at once, so points Realtime brings meanwhile are not counted twice.
        onEarned(points);
        _burstEnd = Timer(burstDuration, () {
          _burst = null;
          _notify();
        });
      case Failed(:final failure):
        // Kept in the bubble, where the message shows.
        _chosen = mission.id;
        _completeError = (id: mission.id, text: completeMessages[failure]!);
    }
    _notify();
  }

  /// Starts the expired mission in the bubble again.
  Future<void> relaunch() async {
    final mission = shown;
    if (mission == null || _busy || _burst != null) return;
    // The other parent may have launched one meanwhile.
    if (!canLaunchMission(running, maxRunningMissions)) {
      _relaunchError = (id: mission.id, text: relaunchMessages[RelaunchFailure.tooMany]!);
      return _notify();
    }
    _busy = true;
    _relaunchError = null;
    _withdrawError = null;
    _notify();
    final result = await store.relaunch(mission.id);
    _busy = false;
    if (result case Failed(:final failure)) {
      _chosen = mission.id;
      _relaunchError = (id: mission.id, text: relaunchMessages[failure]!);
    }
    _notify();
  }

  /// Withdraws the mission in the bubble, or closes it once over. No point moves.
  Future<void> withdraw() async {
    final mission = shown;
    if (mission == null || _busy || _burst != null) return;
    _busy = true;
    _withdrawError = null;
    _completeError = null;
    _notify();
    final result = await store.withdraw(mission.id);
    _busy = false;
    if (result case Failed(:final failure)) {
      // Over, the mission is closed rather than withdrawn: the message says the word touched.
      final over = !isRunning(mission, _clock());
      _withdrawError = (over ? closeMessages : withdrawMessages)[failure];
    }
    _notify();
  }

  @override
  void dispose() {
    _disposed = true;
    store.removeListener(_changed);
    _ticker.cancel();
    _end?.cancel();
    _burstEnd?.cancel();
    _lifecycle.dispose();
    super.dispose();
  }
}
