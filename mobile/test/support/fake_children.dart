import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/domain/child.dart';

/// The family's children without network. [otherPhone] adds a child as the other parent would,
/// and tells the watchers.
class FakeChildrenRepository implements ChildrenRepository {
  FakeChildrenRepository({List<Child>? children, Map<String, int>? totals})
    : children = children ?? [],
      totals = totals ?? {};

  final List<Child> children;
  final Map<String, int> totals;

  /// The failure the next read returns, once.
  DataFailure? nextRead;

  /// The failure the next new child gets, once.
  NewChildFailure? nextAdd;

  /// Held until completed, to see the screen while a new child waits.
  Completer<void>? hold;

  /// Held until completed, to see a read still waiting.
  Completer<void>? readHold;

  var reads = 0;
  final watchers = <void Function()>[];
  var stopped = 0;

  @override
  Future<Result<List<Child>, DataFailure>> listChildren() async {
    reads++;
    await readHold?.future;
    final failure = nextRead;
    nextRead = null;
    return failure != null ? Failed(failure) : Ok(List.of(children));
  }

  @override
  Future<Result<Map<String, int>, DataFailure>> listTotals() async => Ok(Map.of(totals));

  @override
  Future<Result<Child, NewChildFailure>> addChild({
    required String firstName,
    required Species species,
    required Palette palette,
  }) async {
    if (!isFirstName(firstName)) return const Failed(NewChildFailure.invalidFirstName);
    await hold?.future;
    final failure = nextAdd;
    nextAdd = null;
    if (failure != null) return Failed(failure);
    final child = Child(
      id: 'child-${children.length + 1}',
      firstName: normalizeFirstName(firstName),
      species: species,
      palette: palette,
    );
    children.add(child);
    return Ok(child);
  }

  /// The failure the next outfit gets, once.
  DataFailure? nextDress;

  /// Held until completed, to see an outfit while it is saved.
  Completer<void>? dressHold;
  final outfits = <(String, List<String>)>[];

  /// The outfits asked for, as each request starts.
  final dressing = <List<String>>[];

  @override
  Future<Result<void, DataFailure>> dress(String childId, List<String> accessories) async {
    dressing.add(accessories);
    await dressHold?.future;
    final failure = nextDress;
    nextDress = null;
    if (failure != null) return Failed(failure);
    outfits.add((childId, accessories));
    final index = children.indexWhere((child) => child.id == childId);
    if (index >= 0) children[index] = children[index].dressed(accessories);
    return const Ok(null);
  }

  @override
  void Function() watchFamily(String familyId, void Function() onChange) {
    watchers.add(onChange);
    return () {
      watchers.remove(onChange);
      stopped++;
    };
  }

  /// The other parent adds [child], or gives points: the watchers hear of it.
  void otherPhone({Child? child, Map<String, int>? totals}) {
    if (child != null) children.add(child);
    if (totals != null) this.totals.addAll(totals);
    for (final watcher in List.of(watchers)) {
      watcher();
    }
  }
}
