import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../config/game.dart';
import '../../data/meals_repository.dart';
import '../../data/result.dart';
import '../../data/sleeps_repository.dart';
import '../../domain/meal.dart';
import '../sound/sounds.dart';
import 'care_messages.dart';
import 'family_list.dart';
import 'meals_store.dart';
import 'sleeps_store.dart';

/// A little after a time, so it has surely passed when the time is read.
const _after = Duration(milliseconds: 50);

/// How long the total waits after a care, for its animation: the meal, the poop spinning away.
const mealHold = Duration(milliseconds: 2600);
const poopHold = Duration(milliseconds: 800);

/// How long a cleaned poop spins away.
const poopSpin = Duration(milliseconds: 800);

/// A care's points, rising over the creature while the total shown waits for them.
typedef CareHold = ({int key, int totalBefore, int points});

/// A poop on screen, in its place by the creature; [leaving] while it spins away, cleaned.
typedef ShownPoop = ({String id, int slot, bool leaving});

class _Leaving {
  _Leaving(this.id, this.slot);
  final String id;
  final int slot;
  var spun = false;
  var saved = false;
}

/// A child's care (ADR 0028, 0030), as the web app's useFeeding, usePoops and useSleeping: whether
/// the creature is full, its poops, whether it sleeps, and the care given here. Full and the poops
/// are read from the meals and the time, read again right when the creature is hungry again or a
/// poop appears. Each care's point is counted at once ([onEarned]); the total shown waits for the
/// care's animation ([hold]).
class ChildCare extends ChangeNotifier {
  ChildCare({
    required this.meals,
    required this.sleeps,
    required this.childId,
    required this.firstName,
    required DateTime Function() clock,
    required this.total,
    required this.onEarned,
    this.play = _silent,
  }) : _clock = clock {
    _now = clock();
    meals.addListener(_changed);
    sleeps.addListener(_notify);
    _lifecycle = AppLifecycleListener(onResume: _tick);
    _plan();
  }

  final MealsStore meals;
  final SleepsStore sleeps;
  final String childId;

  /// The child's first name, read when a care is done.
  final String Function() firstName;
  final DateTime Function() _clock;

  /// The total saved now, before a care's point.
  final int Function() total;
  final void Function(int points) onEarned;

  /// Plays a care's sound: the meal's crunch, the poop's bubbles, the night's lullaby.
  final void Function(Sound sound) play;

  static void _silent(Sound sound) {}

  late DateTime _now;
  late final AppLifecycleListener _lifecycle;
  Timer? _timer;
  Timer? _holdEnd;
  final _timers = <Timer>[];
  var _disposed = false;

  var _feeding = false;
  String? _feedError;
  final _leaving = <_Leaving>[];
  final _cleaning = <String>{};
  String? _cleanError;
  String? _sleepError;
  var _eaten = 0;
  CareHold? _hold;
  ({int key, String text})? _said;

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  void _changed() {
    _plan();
    _notify();
  }

  void _tick() {
    _now = _clock();
    _plan();
    _notify();
  }

  /// Reads the time again right when the creature is hungry again, or the next poop appears.
  void _plan() {
    _timer?.cancel();
    final mine = meals.of(childId);
    final now = _clock();
    final last = lastMealAt(mine, childId);
    final hungry = last == null ? null : fullUntil(last, mealFullMinutes);
    final poop = nextPoopAt(mine, childId, now, poopDelayMinutes);
    final next = [?hungry, ?poop]
        .where((at) => at.isAfter(now))
        .fold<DateTime?>(
          null,
          (soonest, at) => soonest == null || at.isBefore(soonest) ? at : soonest,
        );
    if (next != null) _timer = Timer(next.difference(now) + _after, _tick);
  }

  /// The meals are read: the creature can be fed, or is full.
  bool get mealsReady => meals.state is ListReady<Meal>;

  /// The meals could not be read: [retryMeals] tries again.
  bool get mealsFailed => meals.state is ListFailed<Meal>;
  void retryMeals() => meals.retry();

  /// Whether the creature has eaten too recently to eat again: « Nourrir » waits.
  bool get full => isFull(lastMealAt(meals.of(childId), childId), _now, mealFullMinutes);

  /// A meal is being saved.
  bool get feeding => _feeding;
  String? get feedError => _feedError;

  /// How many meals were eaten here: each one plays at the creature's mouth.
  int get eaten => _eaten;

  /// A care's points rising over the creature, the total shown waiting for them.
  CareHold? get hold => _hold;

  /// What VoiceOver reads once a care is done (a new key reads it again).
  ({int key, String text})? get said => _said;

  void _say(String text) => _said = (key: (_said?.key ?? 0) + 1, text: text);

  /// The care's point: counted at once, shown once the care is over. A care during another keeps
  /// the total where it was before the first, until both are over.
  void _reward(Duration wait) {
    _hold = (
      key: (_hold?.key ?? 0) + 1,
      totalBefore: _hold?.totalBefore ?? total(),
      points: (_hold?.points ?? 0) + carePoints,
    );
    onEarned(carePoints);
    _holdEnd?.cancel();
    _holdEnd = Timer(wait, () {
      _hold = null;
      _notify();
    });
  }

  /// Feeds the creature, unless it is full or a meal is on its way.
  Future<void> feed() async {
    if (_feeding || full || !mealsReady) return;
    _feeding = true;
    _feedError = null;
    _notify();
    final result = await meals.feed(childId);
    _feeding = false;
    switch (result) {
      case Ok():
        _eaten++;
        play(Sound.crunch);
        _say(ateText(firstName(), carePoints));
        _reward(mealHold);
      // Fed first on the other phone: the meals read again show it full, nothing else to say.
      case Failed(failure: FeedFailure.full):
        break;
      case Failed(:final failure):
        _feedError = feedMessages[failure];
    }
    _tick();
  }

  /// The poops to show: those leaving keep their place while they spin away, so the others never
  /// jump under the finger; the others take the free places, in order.
  List<ShownPoop> get poops {
    final visible = visiblePoops(
      meals.of(childId),
      childId,
      _now,
      poopDelayMinutes,
      maxVisiblePoops,
    );
    final taken = {for (final poop in _leaving) poop.slot};
    final free = [
      for (var slot = 0; slot < maxVisiblePoops; slot++)
        if (!taken.contains(slot)) slot,
    ];
    final staying = [
      for (final meal in visible)
        if (!_leaving.any((poop) => poop.id == meal.id)) meal,
    ];
    return [
      for (final poop in _leaving)
        if (!poop.spun) (id: poop.id, slot: poop.slot, leaving: true),
      for (final (index, meal) in staying.take(free.length).indexed)
        (id: meal.id, slot: free[index], leaving: false),
    ];
  }

  String? get cleanError => _cleanError;

  void _settle(String id, {bool spun = false, bool saved = false}) {
    for (final poop in _leaving) {
      if (poop.id != id) continue;
      poop.spun |= spun;
      poop.saved |= saved;
    }
    _leaving.removeWhere((poop) => poop.spun && poop.saved);
    _notify();
  }

  /// Cleans a poop: it spins away at once from its [slot], while the cleaning is saved.
  Future<void> clean(String id, int slot) async {
    if (_cleaning.contains(id)) return;
    _cleaning.add(id);
    _cleanError = null;
    _leaving.add(_Leaving(id, slot));
    _timers.add(Timer(poopSpin, () => _settle(id, spun: true)));
    _notify();
    final result = await meals.clean(id);
    _cleaning.remove(id);
    switch (result) {
      case Ok():
        play(Sound.bubbles);
        _say(cleanedText(firstName(), carePoints));
        _reward(poopHold);
        _settle(id, saved: true);
      // Cleaned or gone on the other phone: the meals read again take it away.
      case Failed(failure: CleanFailure.cleaned || CleanFailure.gone):
        _settle(id, saved: true);
      case Failed(:final failure):
        // Nothing was saved: the poop comes back to its place.
        _leaving.removeWhere((poop) => poop.id == id);
        _cleanError = cleanMessages[failure];
        _notify();
    }
  }

  /// The sleeps are read: until then, « Dormir » waits.
  bool get sleepReady => sleeps.state is ListReady<Sleep>;

  /// Whether the creature sleeps (an egg never does: the screen decides).
  bool get asleep => sleeps.asleep(childId);
  String? get sleepError => _sleepError;

  /// Puts the creature to bed, or wakes it up: the screen turns to night, or to day, at once.
  Future<void> toggleSleep() => _setAsleep(!asleep);

  /// Wakes the creature up, before a celebration shows.
  Future<void> wake() async {
    if (asleep) await _setAsleep(false);
  }

  Future<void> _setAsleep(bool asleep) async {
    if (!sleepReady) return;
    _sleepError = null;
    final result = sleeps.setAsleep(childId, asleep);
    play(asleep ? Sound.night : Sound.morning);
    _say(sleepText(firstName(), asleep: asleep));
    _notify();
    switch (await result) {
      case Ok() || Failed(failure: SleepFailure.gone):
        break;
      case Failed(:final failure):
        _sleepError = sleepMessage(network: failure == SleepFailure.network, bed: asleep);
        _notify();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    meals.removeListener(_changed);
    sleeps.removeListener(_notify);
    _timer?.cancel();
    _holdEnd?.cancel();
    for (final timer in _timers) {
      timer.cancel();
    }
    _lifecycle.dispose();
    super.dispose();
  }
}
