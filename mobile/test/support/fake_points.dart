import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/points_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/domain/history.dart';
import 'package:eclo/domain/undo.dart';

import 'fake_children.dart';

/// Points given without network: added to the totals of [children], as the database would, and
/// kept in each child's history, newest first.
class FakePointsRepository implements PointsRepository {
  FakePointsRepository(this.children, {DateTime Function()? clock}) : clock = clock ?? DateTime.now;

  final FakeChildrenRepository children;
  final DateTime Function() clock;
  final gifts = <(String, Gift)>[];

  /// Each child's points, the newest first.
  final events = <String, List<HistoryEntry>>{};
  var _ids = 0;

  /// The failure the next gift gets, once.
  DataFailure? nextGive;

  /// Held until completed, to see the sheet while the points are sent.
  Completer<void>? hold;

  /// The failure the next page of history gets, once.
  DataFailure? nextHistory;

  /// The failure the next undo gets, once.
  UndoFailure? nextUndo;

  /// Held until completed, to see an undo while it is sent.
  Completer<void>? undoHold;

  var historyReads = 0;
  final undone = <String>[];

  /// Adds a point to [childId]'s history, as the database would, and returns it.
  HistoryEntry record(
    String childId,
    int points, {
    String? reason,
    String categoryId = 'free',
    Giver by = Giver.me,
    DateTime? givenAt,
  }) {
    final entry = HistoryEntry(
      id: 'point-${++_ids}',
      categoryId: categoryId,
      reason: reason,
      points: points,
      givenAt: givenAt ?? clock(),
      by: by,
    );
    events.putIfAbsent(childId, () => []).insert(0, entry);
    children.totals[childId] = (children.totals[childId] ?? 0) + points;
    return entry;
  }

  /// The other parent gives points: the watchers hear of it.
  void otherGives(String childId, int points, String reason) {
    record(childId, points, reason: reason, by: Giver.other);
    children.otherPhone();
  }

  @override
  Future<Result<void, DataFailure>> givePoints(String childId, Gift gift) async {
    await hold?.future;
    final failure = nextGive;
    nextGive = null;
    if (failure != null) return Failed(failure);
    gifts.add((childId, gift));
    record(childId, gift.points, reason: gift.reason);
    return const Ok(null);
  }

  @override
  Future<Result<HistoryPage, DataFailure>> listHistory(String childId, int page) async {
    historyReads++;
    final failure = nextHistory;
    nextHistory = null;
    if (failure != null) return Failed(failure);
    final all = events[childId] ?? const [];
    final from = page * historyPageSize;
    return Ok(
      HistoryPage(
        all.skip(from).take(historyPageSize).toList(),
        hasMore: all.length > from + historyPageSize,
      ),
    );
  }

  @override
  Future<Result<void, UndoFailure>> undoPoint(String id) async {
    await undoHold?.future;
    final failure = nextUndo;
    nextUndo = null;
    if (failure != null) return Failed(failure);
    for (final MapEntry(key: childId, value: list) in events.entries) {
      final index = list.indexWhere((entry) => entry.id == id);
      if (index < 0) continue;
      final entry = list[index];
      if (entry.by != Giver.me || !canUndo(entry.givenAt, clock(), undoWindowMinutes)) break;
      list.removeAt(index);
      children.totals[childId] = children.totals[childId]! - entry.points;
      undone.add(id);
      return const Ok(null);
    }
    return const Failed(UndoFailure.tooLate);
  }
}
