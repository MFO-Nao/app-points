import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/meals_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/sleeps_repository.dart';
import 'package:eclo/domain/meal.dart';

import 'fake_children.dart';

/// The family's meals without network, on [clock], with the database's rules: no meal while full,
/// a poop cleaned once, and the care point given with each, added to the children's totals.
/// [otherPhone] tells the watchers, as Realtime would.
class FakeMealsRepository implements MealsRepository {
  FakeMealsRepository(this.children, {required this.clock});

  final FakeChildrenRepository children;
  DateTime Function() clock;
  final meals = <Meal>[];

  DataFailure? nextRead;
  FeedFailure? nextFeed;
  CleanFailure? nextClean;

  /// Held until completed, to see a request on its way.
  Completer<void>? hold;

  var reads = 0;
  var feeds = 0;
  var cleanings = 0;
  final watchers = <void Function()>[];
  var stopped = 0;
  var _ids = 0;

  /// A meal eaten by [childId] [ago], as the other phone or a test sets it.
  Meal ate(String childId, {Duration ago = Duration.zero, bool cleaned = false}) {
    final meal = Meal(
      id: 'meal-${++_ids}',
      childId: childId,
      eatenAt: clock().subtract(ago),
      cleaned: cleaned,
    );
    meals.add(meal);
    return meal;
  }

  void _earn(String childId) =>
      children.totals[childId] = (children.totals[childId] ?? 0) + carePoints;

  @override
  Future<Result<List<Meal>, DataFailure>> listMeals() async {
    reads++;
    await hold?.future;
    final failure = nextRead;
    nextRead = null;
    return failure != null ? Failed(failure) : Ok(List.of(meals));
  }

  @override
  Future<Result<Meal, FeedFailure>> feed(String childId) async {
    feeds++;
    await hold?.future;
    final failure = nextFeed;
    nextFeed = null;
    if (failure != null) return Failed(failure);
    if (isFull(lastMealAt(meals, childId), clock(), mealFullMinutes)) {
      return const Failed(FeedFailure.full);
    }
    final meal = ate(childId);
    _earn(childId);
    return Ok(meal);
  }

  @override
  Future<Result<Meal, CleanFailure>> cleanPoop(String mealId) async {
    cleanings++;
    await hold?.future;
    final failure = nextClean;
    nextClean = null;
    if (failure != null) return Failed(failure);
    final index = meals.indexWhere((meal) => meal.id == mealId);
    if (index == -1) return const Failed(CleanFailure.gone);
    final meal = meals[index];
    if (meal.cleaned) return const Failed(CleanFailure.cleaned);
    final cleaned = Meal(id: meal.id, childId: meal.childId, eatenAt: meal.eatenAt, cleaned: true);
    meals[index] = cleaned;
    _earn(meal.childId);
    return Ok(cleaned);
  }

  @override
  void Function() watchMeals(String familyId, void Function() onChange) {
    watchers.add(onChange);
    return () {
      watchers.remove(onChange);
      stopped++;
    };
  }

  /// A change made on the other phone: Realtime tells every watcher.
  void otherPhone() {
    for (final watcher in List.of(watchers)) {
      watcher();
    }
  }
}

/// The family's sleeps without network. [otherPhone] tells the watchers, as Realtime would.
class FakeSleepsRepository implements SleepsRepository {
  final sleeps = <String, bool>{};

  DataFailure? nextRead;
  SleepFailure? nextSet;

  /// Held until completed, to see a request on its way.
  Completer<void>? hold;

  var reads = 0;
  final watchers = <void Function()>[];
  var stopped = 0;

  @override
  Future<Result<List<Sleep>, DataFailure>> listSleeps() async {
    reads++;
    await hold?.future;
    final failure = nextRead;
    nextRead = null;
    if (failure != null) return Failed(failure);
    return Ok([
      for (final MapEntry(:key, :value) in sleeps.entries) Sleep(childId: key, asleep: value),
    ]);
  }

  @override
  Future<Result<Sleep, SleepFailure>> setAsleep(String childId, bool asleep) async {
    await hold?.future;
    final failure = nextSet;
    nextSet = null;
    if (failure != null) return Failed(failure);
    sleeps[childId] = asleep;
    return Ok(Sleep(childId: childId, asleep: asleep));
  }

  @override
  void Function() watchSleeps(String familyId, void Function() onChange) {
    watchers.add(onChange);
    return () {
      watchers.remove(onChange);
      stopped++;
    };
  }

  /// A change made on the other phone: Realtime tells every watcher.
  void otherPhone() {
    for (final watcher in List.of(watchers)) {
      watcher();
    }
  }
}
