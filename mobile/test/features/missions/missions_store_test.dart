import 'dart:async';

import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/missions_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/features/missions/child_missions.dart';
import 'package:eclo/features/missions/missions_store.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/fake_children.dart';
import '../../support/fake_missions.dart';

final now = DateTime.utc(2026, 12, 16, 10);

void main() {
  late FakeMissionsRepository repository;
  late MissionsStore store;

  void open() {
    repository = FakeMissionsRepository(FakeChildrenRepository(), clock: () => now);
    store = MissionsStore(repository, 'family-1');
  }

  List<Mission> shown() => (store.state as MissionsReady).missions;

  testWidgets('reads the missions, follows the other phone once a burst is over, and stops', (
    tester,
  ) async {
    open();
    final mission = repository.running('child-1');
    store.start();
    expect(store.state, isA<MissionsLoading>());
    await tester.pump();
    expect(shown().single.id, mission.id);
    expect((store.state as MissionsReady).of('child-1'), hasLength(1));
    expect((store.state as MissionsReady).of('child-2'), isEmpty);

    repository.running('child-2');
    repository
      ..otherPhone()
      ..otherPhone()
      ..otherPhone();
    await tester.pump(missionsRefreshDelay ~/ 2);
    expect(repository.reads, 1);
    await tester.pump(missionsRefreshDelay);
    expect(repository.reads, 2);
    expect(shown(), hasLength(2));

    store.dispose();
    expect(repository.stopped, 1);
  });

  testWidgets('a failed read says so, a later one in the background keeps the missions', (
    tester,
  ) async {
    open();
    repository.nextRead = DataFailure.network;
    store.start();
    addTearDown(store.dispose);
    await tester.pump();
    expect((store.state as MissionsFailed).failure, DataFailure.network);

    store.retry();
    expect(store.state, isA<MissionsLoading>());
    await tester.pump();
    expect(shown(), isEmpty);

    repository.nextRead = DataFailure.network;
    store.changed();
    await tester.pump(missionsRefreshDelay);
    expect(store.state, isA<MissionsReady>());
  });

  testWidgets('a read gone before a change made here never brings the old missions back', (
    tester,
  ) async {
    open();
    final mission = repository.running('child-1');
    store.start();
    addTearDown(store.dispose);
    await tester.pump();

    repository.hold = Completer<void>();
    store.changed();
    await tester.pump(missionsRefreshDelay);
    final withdrawing = store.withdraw(mission.id);
    repository.hold!.complete();
    await tester.pump();
    expect(await withdrawing, isA<Ok<void, DataFailure>>());
    expect(shown(), isEmpty);
  });

  testWidgets('launches, completes, relaunches and withdraws, keeping the missions in step', (
    tester,
  ) async {
    open();
    store.start();
    addTearDown(store.dispose);
    await tester.pump();

    final launched = await store.launch(
      'child-1',
      const NewMission(title: 'Lire', points: 5, durationMinutes: 30),
    );
    final mission = (launched as Ok<Mission, LaunchFailure>).value;
    expect(shown().single.id, mission.id);

    final completed = await store.complete(mission.id);
    expect((completed as Ok<int, CompleteFailure>).value, 5);
    expect(shown().single.done, isTrue);
    expect(repository.children.totals['child-1'], 5);

    final over = repository.running('child-1', left: const Duration(minutes: -1));
    store.changed();
    await tester.pump(missionsRefreshDelay);
    final relaunched = await store.relaunch(over.id);
    expect((relaunched as Ok<Mission, RelaunchFailure>).value.endsAt.isAfter(now), isTrue);
    expect(shown().firstWhere((m) => m.id == over.id).endsAt.isAfter(now), isTrue);

    await store.withdraw(over.id);
    expect(shown().map((m) => m.id), [mission.id]);
  });

  testWidgets('reads again when the other phone was ahead, not after a network failure', (
    tester,
  ) async {
    open();
    final mission = repository.running('child-1');
    store.start();
    addTearDown(store.dispose);
    await tester.pump();
    var reads = repository.reads;

    repository.nextComplete = CompleteFailure.network;
    expect(((await store.complete(mission.id)) as Failed).failure, CompleteFailure.network);
    expect(repository.reads, reads);

    repository.missions.clear();
    expect(((await store.complete(mission.id)) as Failed).failure, CompleteFailure.gone);
    expect(repository.reads, ++reads);
    expect(shown(), isEmpty);

    repository.nextRelaunch = RelaunchFailure.tooMany;
    expect(((await store.relaunch(mission.id)) as Failed).failure, RelaunchFailure.tooMany);
    expect(repository.reads, reads);
    expect(((await store.relaunch(mission.id)) as Failed).failure, RelaunchFailure.gone);
    expect(repository.reads, ++reads);

    repository.nextLaunch = LaunchFailure.tooMany;
    final launch = store.launch(
      'child-1',
      const NewMission(title: 'Lire', points: 5, durationMinutes: 30),
    );
    expect(((await launch) as Failed).failure, LaunchFailure.tooMany);
    repository.nextWithdraw = DataFailure.unknown;
    expect(((await store.withdraw('x')) as Failed).failure, DataFailure.unknown);
  });

  testWidgets(
    'a launch asked twice says so, and one asked while a mission is saved leaves the bubble '
    'to it',
    (tester) async {
      open();
      final first = repository.running('child-1');
      store.start();
      addTearDown(store.dispose);
      await tester.pump();
      final missions = ChildMissions(
        store: store,
        childId: 'child-1',
        clock: () => now,
        onEarned: (_) {},
      );
      addTearDown(missions.dispose);
      const mission = NewMission(title: 'Lire', points: 5, durationMinutes: 30);

      repository.hold = Completer<void>();
      final completing = missions.complete(0);
      final launching = missions.launch(mission);
      expect(await missions.launch(mission), isNotNull);
      repository.nextComplete = CompleteFailure.network;
      repository.hold!.complete();
      await tester.pump();
      await completing;
      expect(await launching, isNull);
      expect(missions.shown?.id, first.id);
      expect(missions.error, isNotNull);
    },
  );
}
