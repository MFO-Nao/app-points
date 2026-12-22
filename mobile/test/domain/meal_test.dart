import 'package:eclo/domain/meal.dart';
import 'package:flutter_test/flutter_test.dart';

class Meal implements Digested {
  Meal(this.id, this.eatenAt, {this.childId = 'lea', this.cleaned = false});
  @override
  final String id;
  @override
  final String childId;
  @override
  final DateTime eatenAt;
  @override
  final bool cleaned;
}

final noon = DateTime.utc(2026, 12, 18, 12);
DateTime at(int minutes) => noon.add(Duration(minutes: minutes));

void main() {
  test('the last meal is the latest of the child, whatever the order', () {
    final meals = [Meal('a', at(0)), Meal('b', at(30)), Meal('c', at(60), childId: 'tom')];
    expect(lastMealAt(meals, 'lea'), at(30));
    expect(lastMealAt(meals.reversed, 'lea'), at(30));
    expect(lastMealAt(meals, 'zoe'), isNull);
  });

  test('a creature stays full until the time is up, not one moment longer', () {
    expect(fullUntil(noon, 120), at(120));
    expect(isFull(null, noon, 120), isFalse);
    expect(isFull(noon, at(119), 120), isTrue);
    expect(isFull(noon, at(120), 120), isFalse);
  });

  test('a poop appears after its delay, the oldest first, until it is cleaned', () {
    final meals = [
      Meal('b', at(60)),
      Meal('a', at(0)),
      Meal('c', at(120), cleaned: true),
      Meal('d', at(0), childId: 'tom'),
    ];
    expect(poopAt(noon, 180), at(180));
    expect(visiblePoops(meals, 'lea', at(179), 180, 3), isEmpty);
    expect(visiblePoops(meals, 'lea', at(180), 180, 3).map((m) => m.id), ['a']);
    expect(visiblePoops(meals, 'lea', at(400), 180, 3).map((m) => m.id), ['a', 'b']);
  });

  test('only the last poops that appeared count, cleaned or not', () {
    final meals = [for (var i = 0; i < 5; i++) Meal('$i', at(i * 10), cleaned: i == 4)];
    expect(visiblePoops(meals, 'lea', at(500), 180, 3).map((m) => m.id), ['2', '3']);
  });

  test('the next poop is the first to come of those not cleaned', () {
    final meals = [
      Meal('a', at(0)),
      Meal('b', at(60)),
      Meal('c', at(30), cleaned: true),
      Meal('d', at(10), childId: 'tom'),
    ];
    expect(nextPoopAt(meals, 'lea', noon, 180), at(180));
    expect(nextPoopAt(meals, 'lea', at(180), 180), at(240));
    expect(nextPoopAt(meals, 'lea', at(240), 180), isNull);
  });
}
