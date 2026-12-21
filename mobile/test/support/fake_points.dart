import 'dart:async';

import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/points_repository.dart';
import 'package:eclo/data/result.dart';

import 'fake_children.dart';

/// Points given without network: added to the totals of [children], as the database would.
class FakePointsRepository implements PointsRepository {
  FakePointsRepository(this.children);

  final FakeChildrenRepository children;
  final gifts = <(String, Gift)>[];

  /// The failure the next gift gets, once.
  DataFailure? nextGive;

  /// Held until completed, to see the sheet while the points are sent.
  Completer<void>? hold;

  @override
  Future<Result<void, DataFailure>> givePoints(String childId, Gift gift) async {
    await hold?.future;
    final failure = nextGive;
    nextGive = null;
    if (failure != null) return Failed(failure);
    gifts.add((childId, gift));
    children.totals[childId] = (children.totals[childId] ?? 0) + gift.points;
    return const Ok(null);
  }
}
