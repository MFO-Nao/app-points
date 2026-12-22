import 'dart:async';

import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/missions_repository.dart';
import 'package:eclo/data/result.dart';

import 'fake_children.dart';

/// The family's missions without network, on [clock], with the database's rules: the times set on
/// launch, points given once, nothing done once over. A mission done adds its points to the
/// children's totals. [otherPhone] tells the watchers, as Realtime would.
class FakeMissionsRepository implements MissionsRepository {
  FakeMissionsRepository(this.children, {required this.clock, List<Mission>? missions})
    : missions = missions ?? [];

  final FakeChildrenRepository children;
  DateTime Function() clock;
  final List<Mission> missions;

  DataFailure? nextRead;
  LaunchFailure? nextLaunch;
  CompleteFailure? nextComplete;
  RelaunchFailure? nextRelaunch;
  DataFailure? nextWithdraw;

  /// Held until completed, to see a request on its way.
  Completer<void>? hold;

  var reads = 0;
  var completions = 0;
  final watchers = <void Function()>[];
  var stopped = 0;
  var _ids = 0;

  /// A mission running for [childId], as the other phone or a test sets it.
  Mission running(
    String childId, {
    String title = 'Ranger ta chambre',
    int points = 20,
    Duration left = const Duration(minutes: 30),
    Duration length = const Duration(hours: 1),
  }) {
    final endsAt = clock().add(left);
    final mission = Mission(
      id: 'mission-${++_ids}',
      childId: childId,
      title: title,
      points: points,
      durationMinutes: length.inMinutes,
      createdAt: endsAt.subtract(length),
      endsAt: endsAt,
      done: false,
    );
    missions.add(mission);
    return mission;
  }

  @override
  Future<Result<List<Mission>, DataFailure>> listMissions() async {
    reads++;
    await hold?.future;
    final failure = nextRead;
    nextRead = null;
    return failure != null ? Failed(failure) : Ok(List.of(missions));
  }

  @override
  Future<Result<Mission, LaunchFailure>> launchMission(String childId, NewMission mission) async {
    await hold?.future;
    final failure = nextLaunch;
    nextLaunch = null;
    if (failure != null) return Failed(failure);
    final now = clock();
    final saved = Mission(
      id: 'mission-${++_ids}',
      childId: childId,
      title: mission.title,
      points: mission.points,
      durationMinutes: mission.durationMinutes,
      createdAt: now,
      endsAt: now.add(Duration(minutes: mission.durationMinutes)),
      done: false,
    );
    missions.add(saved);
    return Ok(saved);
  }

  @override
  Future<Result<int, CompleteFailure>> completeMission(String id) async {
    completions++;
    await hold?.future;
    final failure = nextComplete;
    nextComplete = null;
    if (failure != null) return Failed(failure);
    final index = missions.indexWhere((m) => m.id == id);
    if (index < 0) return const Failed(CompleteFailure.gone);
    final mission = missions[index];
    if (mission.done) return const Failed(CompleteFailure.done);
    if (!mission.endsAt.isAfter(clock())) return const Failed(CompleteFailure.expired);
    missions[index] = mission.completed();
    children.totals[mission.childId] = (children.totals[mission.childId] ?? 0) + mission.points;
    return Ok(mission.points);
  }

  @override
  Future<Result<Mission, RelaunchFailure>> relaunchMission(String id) async {
    await hold?.future;
    final failure = nextRelaunch;
    nextRelaunch = null;
    if (failure != null) return Failed(failure);
    final index = missions.indexWhere((m) => m.id == id);
    if (index < 0) return const Failed(RelaunchFailure.gone);
    final mission = missions[index];
    if (mission.done) return const Failed(RelaunchFailure.done);
    final now = clock();
    if (mission.endsAt.isAfter(now)) return const Failed(RelaunchFailure.running);
    final started = Mission(
      id: mission.id,
      childId: mission.childId,
      title: mission.title,
      points: mission.points,
      durationMinutes: mission.durationMinutes,
      createdAt: now,
      endsAt: now.add(Duration(minutes: mission.durationMinutes)),
      done: false,
    );
    missions[index] = started;
    return Ok(started);
  }

  @override
  Future<Result<void, DataFailure>> withdrawMission(String id) async {
    await hold?.future;
    final failure = nextWithdraw;
    nextWithdraw = null;
    if (failure != null) return Failed(failure);
    missions.removeWhere((m) => m.id == id);
    return const Ok(null);
  }

  @override
  void Function() watchMissions(String familyId, void Function() onChange) {
    watchers.add(onChange);
    return () {
      watchers.remove(onChange);
      stopped++;
    };
  }

  /// The other parent changed the missions: the watchers hear of it.
  void otherPhone() {
    for (final watcher in List.of(watchers)) {
      watcher();
    }
  }
}
