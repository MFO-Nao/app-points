import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/meals_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/sleeps_repository.dart';
import 'package:eclo/features/care/family_list.dart';
import 'package:eclo/features/care/meals_store.dart';
import 'package:eclo/features/care/sleeps_store.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/fake_care.dart';
import '../../support/fake_children.dart';

var now = DateTime.utc(2026, 12, 18, 12);

void main() {
  group('meals', () {
    late FakeMealsRepository repository;
    late MealsStore store;

    setUp(() {
      now = DateTime.utc(2026, 12, 18, 12);
      repository = FakeMealsRepository(FakeChildrenRepository(), clock: () => now);
      store = MealsStore(repository, 'family-1');
    });

    testWidgets('reads the meals, follows the other phone once a burst is over, and stops', (
      tester,
    ) async {
      repository.ate('lea');
      store.start();
      expect(store.state, isA<ListLoading<Meal>>());
      expect(store.of('lea'), isEmpty);
      await tester.pump();
      expect(store.of('lea'), hasLength(1));
      expect(store.of('tom'), isEmpty);

      repository.ate('tom');
      repository
        ..otherPhone()
        ..otherPhone();
      await tester.pump(listRefreshDelay ~/ 2);
      expect(repository.reads, 1);
      await tester.pump(listRefreshDelay);
      expect(repository.reads, 2);
      expect(store.of('tom'), hasLength(1));

      store.dispose();
      expect(repository.stopped, 1);
    });

    testWidgets('a failed read says so, a later one in the background keeps the meals', (
      tester,
    ) async {
      repository.nextRead = DataFailure.network;
      store.start();
      addTearDown(store.dispose);
      await tester.pump();
      expect((store.state as ListFailed<Meal>).failure, DataFailure.network);
      store.retry();
      expect(store.state, isA<ListLoading<Meal>>());
      await tester.pump();
      expect(store.items, isEmpty);
      repository.nextRead = DataFailure.network;
      store.changed();
      await tester.pump(listRefreshDelay);
      expect(store.state, isA<ListReady<Meal>>());
    });

    testWidgets('feeds and cleans, with the care points, and reads again when behind', (
      tester,
    ) async {
      store.start();
      addTearDown(store.dispose);
      await tester.pump();

      final fed = await store.feed('lea');
      final meal = (fed as Ok<Meal, FeedFailure>).value;
      expect(store.of('lea').single.id, meal.id);
      expect(repository.children.totals['lea'], carePoints);

      var reads = repository.reads;
      expect(((await store.feed('lea')) as Failed).failure, FeedFailure.full);
      expect(repository.reads, ++reads);
      repository.nextFeed = FeedFailure.network;
      expect(((await store.feed('lea')) as Failed).failure, FeedFailure.network);
      expect(repository.reads, reads);

      expect((await store.clean(meal.id)) as Ok<Meal, CleanFailure>, isA<Ok<Meal, CleanFailure>>());
      expect(store.of('lea').single.cleaned, isTrue);
      expect(repository.children.totals['lea'], carePoints * 2);
      expect(((await store.clean(meal.id)) as Failed).failure, CleanFailure.cleaned);
      expect(repository.reads, ++reads);
      repository.nextClean = CleanFailure.network;
      expect(((await store.clean(meal.id)) as Failed).failure, CleanFailure.network);
      expect(repository.reads, reads);
    });

    testWidgets('a read gone before a meal given here never hides it', (tester) async {
      store.start();
      addTearDown(store.dispose);
      await tester.pump();
      repository.hold = Completer<void>();
      store.changed();
      await tester.pump(listRefreshDelay);
      final feeding = store.feed('lea');
      repository.hold!.complete();
      await tester.pump();
      await feeding;
      expect(store.of('lea'), hasLength(1));
    });
  });

  group('sleeps', () {
    late FakeSleepsRepository repository;
    late SleepsStore store;

    setUp(() {
      repository = FakeSleepsRepository();
      store = SleepsStore(repository, 'family-1');
    });

    testWidgets('reads who sleeps, and follows the other phone', (tester) async {
      repository.sleeps['lea'] = true;
      store.start();
      addTearDown(store.dispose);
      expect(store.asleep('lea'), isFalse);
      await tester.pump();
      expect(store.asleep('lea'), isTrue);
      expect(store.asleep('tom'), isFalse);
      repository
        ..sleeps['lea'] = false
        ..otherPhone();
      await tester.pump(listRefreshDelay);
      expect(store.asleep('lea'), isFalse);
    });

    testWidgets('the night falls at once, and goes back if it could not be saved', (tester) async {
      store.start();
      addTearDown(store.dispose);
      await tester.pump();

      repository.hold = Completer<void>();
      final going = store.setAsleep('lea', true);
      expect(store.asleep('lea'), isTrue);
      repository.hold!.complete();
      repository.hold = null;
      expect(await going, isA<Ok<Sleep, SleepFailure>>());
      expect(repository.sleeps['lea'], isTrue);

      repository.nextSet = SleepFailure.network;
      expect(((await store.setAsleep('lea', false)) as Failed).failure, SleepFailure.network);
      expect(store.asleep('lea'), isTrue);

      final reads = repository.reads;
      repository.nextSet = SleepFailure.gone;
      expect(((await store.setAsleep('lea', false)) as Failed).failure, SleepFailure.gone);
      expect(repository.reads, reads + 1);
    });
  });
}
