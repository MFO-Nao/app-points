import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../data/children_repository.dart' show DataFailure;
import '../../data/missions_repository.dart';
import '../../data/result.dart';

sealed class MissionsState {
  const MissionsState();
}

final class MissionsLoading extends MissionsState {
  const MissionsLoading();
}

final class MissionsFailed extends MissionsState {
  const MissionsFailed(this.failure);
  final DataFailure failure;
}

final class MissionsReady extends MissionsState {
  const MissionsReady(this.missions);
  final List<Mission> missions;

  /// The missions of [childId], whatever their state.
  List<Mission> of(String childId) => [
    for (final mission in missions)
      if (mission.childId == childId) mission,
  ];
}

/// Changes often come in bursts: the missions are read once after the last one.
const missionsRefreshDelay = Duration(milliseconds: 300);

/// The family's missions, kept in step with the database, the missions launched here and the other
/// parent's phone, as the web app's missionsStore. Whether a mission still runs is not kept here: it
/// is read from its end.
class MissionsStore extends ChangeNotifier {
  MissionsStore(this._repository, this.familyId);

  final MissionsRepository _repository;
  final String familyId;
  MissionsState _state = const MissionsLoading();
  void Function()? _stopWatching;
  AppLifecycleListener? _lifecycle;
  Timer? _timer;
  var _disposed = false;

  // Each read and each change made here gets a number: an answer is only shown if nothing happened
  // since its request left, so an older read never brings back a withdrawn mission.
  var _latest = 0;

  MissionsState get state => _state;

  void _set(MissionsState state) {
    if (_disposed) return;
    _state = state;
    notifyListeners();
  }

  /// Reads the missions, then follows the changes made elsewhere.
  void start() {
    unawaited(_read(silent: false));
    _stopWatching = _repository.watchMissions(familyId, changed);
    _lifecycle = AppLifecycleListener(onResume: changed);
  }

  /// Reads the missions again, showing them as loading, after a failure.
  void retry() {
    _set(const MissionsLoading());
    unawaited(_read(silent: false));
  }

  /// The missions may have changed: read them again, once a burst of changes is over.
  void changed() {
    _timer?.cancel();
    _timer = Timer(missionsRefreshDelay, () => unawaited(_read(silent: true)));
  }

  /// Reads the missions; [silent] keeps them on screen if the read fails.
  Future<void> _read({required bool silent}) async {
    final request = ++_latest;
    final result = await _repository.listMissions();
    if (request != _latest) return;
    switch (result) {
      case Ok(value: final missions):
        _set(MissionsReady(missions));
      case Failed(:final failure):
        // A background read that fails keeps the missions on screen: the next change tries again.
        if (!(silent && _state is MissionsReady)) _set(MissionsFailed(failure));
    }
  }

  /// Changes the missions on screen, when they are there.
  void _update(List<Mission> Function(List<Mission> missions) change) {
    _latest++;
    if (_state case MissionsReady(:final missions)) _set(MissionsReady(change(missions)));
  }

  /// Launches a mission for [childId]; once saved, it is among the missions.
  Future<Result<Mission, LaunchFailure>> launch(String childId, NewMission mission) async {
    final result = await _repository.launchMission(childId, mission);
    if (result case Ok(value: final saved)) {
      // Realtime may have brought it already.
      _update((missions) => [saved, ...missions.where((m) => m.id != saved.id)]);
    }
    return result;
  }

  /// Gives a running mission's points; once saved, the mission is done. When the database finds it
  /// done, over or withdrawn on the other phone, the missions are read again.
  Future<Result<int, CompleteFailure>> complete(String id) async {
    final result = await _repository.completeMission(id);
    switch (result) {
      case Ok():
        _update((missions) => [for (final m in missions) m.id == id ? m.completed() : m]);
      case Failed(failure: CompleteFailure.network || CompleteFailure.unknown):
        break;
      case Failed():
        // This phone was behind: the other one did it, withdrew it, or its time is over.
        await _read(silent: true);
    }
    return result;
  }

  /// Starts an expired mission again; when the other phone was ahead, the missions are read again.
  Future<Result<Mission, RelaunchFailure>> relaunch(String id) async {
    final result = await _repository.relaunchMission(id);
    switch (result) {
      case Ok(value: final started):
        _update((missions) => [for (final m in missions) m.id == id ? started : m]);
      case Failed(failure: RelaunchFailure.done || RelaunchFailure.gone || RelaunchFailure.running):
        // This phone was behind: the other one did, closed or relaunched it.
        await _read(silent: true);
      case Failed():
        break;
    }
    return result;
  }

  /// Withdraws (or closes) a mission; once done, it has left the missions.
  Future<Result<void, DataFailure>> withdraw(String id) async {
    final result = await _repository.withdrawMission(id);
    if (result is Ok) {
      _update(
        (missions) => [
          for (final m in missions)
            if (m.id != id) m,
        ],
      );
    }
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
