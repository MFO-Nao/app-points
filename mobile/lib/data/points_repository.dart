import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config/game.dart';
import '../domain/gift.dart';
import '../domain/history.dart';
import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// Points given to the family's children, their history and the undoing of a point given by mistake:
// the same requests as the web app's pointsRepository. Points only add up, but for an undo within
// the window (ADR 0009, 0011); the totals are read with the children (children_repository.dart).

/// What a parent gives a child: how many points, and why.
class Gift {
  const Gift({required this.points, required this.reason});
  final int points;
  final String reason;
}

/// A line of a child's history.
class HistoryEntry {
  const HistoryEntry({
    required this.id,
    required this.categoryId,
    required this.reason,
    required this.points,
    required this.givenAt,
    required this.by,
  });
  final String id;
  final String categoryId;

  /// What the parent wrote; null for points given before parents wrote a reason, and for a care.
  final String? reason;
  final int points;
  final DateTime givenAt;
  final Giver by;
}

/// A page of history, newest first, and whether older points remain.
class HistoryPage {
  const HistoryPage(this.entries, {required this.hasMore});
  final List<HistoryEntry> entries;
  final bool hasMore;
}

/// How many points a page of history shows.
const historyPageSize = 30;

/// Undoing can also be refused by the database: the window is over, or the point is not this
/// parent's.
enum UndoFailure { tooLate, network, unknown }

abstract interface class PointsRepository {
  /// Gives [gift] to the child [childId]. Nothing is saved when it fails.
  Future<Result<void, DataFailure>> givePoints(String childId, Gift gift);

  /// A page of the points of [childId], newest first (page 0 is the most recent).
  Future<Result<HistoryPage, DataFailure>> listHistory(String childId, int page);

  /// Undoes the point [id]; [UndoFailure.tooLate] when the database refuses it.
  Future<Result<void, UndoFailure>> undoPoint(String id);
}

const _columns = 'id, child_id, category_id, reason, points, given_by, given_at';
final _uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');

/// A row of point_events as a line of history, told from [me]'s side, or null when it has
/// another shape.
HistoryEntry? historyEntryOf(Object? row, String? me) {
  if (row
      case {
        'id': final String id,
        'category_id': final String categoryId,
        'reason': final String? reason,
        'points': final int points,
        'given_by': final String? givenBy,
        'given_at': final String givenAt,
      }
      when _uuid.hasMatch(id) &&
          categoryId.isNotEmpty &&
          (reason == null || reason.isNotEmpty) &&
          points > 0 &&
          (givenBy == null || _uuid.hasMatch(givenBy))) {
    final at = DateTime.tryParse(givenAt);
    if (at == null) return null;
    return HistoryEntry(
      id: id,
      categoryId: categoryId,
      reason: reason,
      points: points,
      givenAt: at,
      by: givenBy == null
          ? Giver.unknown
          : givenBy == me
          ? Giver.me
          : Giver.other,
    );
  }
  return null;
}

class SupabasePointsRepository implements PointsRepository {
  SupabasePointsRepository(this._client, {String? Function()? me})
    : _me = me ?? (() => _client.auth.currentUser?.id);
  final SupabaseClient _client;

  /// The signed-in parent, kept on the phone: reading it makes no network call.
  final String? Function() _me;

  @override
  Future<Result<void, DataFailure>> givePoints(String childId, Gift gift) async {
    // The form has already explained what is wrong: this is only a safety net.
    if (!isGiftPoints(gift.points, maxPointsPerGift) || !isReason(gift.reason)) {
      return const Failed(DataFailure.unknown);
    }
    try {
      // The family, the parent and the time are filled in by the database.
      await _client.from('point_events').insert({
        'child_id': childId,
        'points': gift.points,
        'reason': normalizeReason(gift.reason),
      });
      return const Ok(null);
    } on PostgrestException {
      return const Failed(DataFailure.unknown);
    } catch (_) {
      return const Failed(DataFailure.network);
    }
  }

  @override
  Future<Result<HistoryPage, DataFailure>> listHistory(String childId, int page) async {
    final from = page * historyPageSize;
    try {
      // One more row than a page tells whether older points remain.
      final rows = await _client
          .from('point_events')
          .select(_columns)
          .eq('child_id', childId)
          .order('given_at', ascending: false)
          .order('id', ascending: false)
          .range(from, from + historyPageSize);
      final me = _me();
      final entries = <HistoryEntry>[];
      for (final row in rows) {
        final entry = historyEntryOf(row, me);
        if (entry == null) return const Failed(DataFailure.unknown);
        entries.add(entry);
      }
      return Ok(
        HistoryPage(
          entries.take(historyPageSize).toList(),
          hasMore: entries.length > historyPageSize,
        ),
      );
    } on PostgrestException {
      return const Failed(DataFailure.unknown);
    } catch (_) {
      return const Failed(DataFailure.network);
    }
  }

  @override
  Future<Result<void, UndoFailure>> undoPoint(String id) async {
    try {
      final rows = await _client.from('point_events').delete().eq('id', id).select('id');
      // Row level security hides what this parent may not undo: nothing deleted means too late.
      return rows.length == 1 ? const Ok(null) : const Failed(UndoFailure.tooLate);
    } on PostgrestException {
      return const Failed(UndoFailure.unknown);
    } catch (_) {
      return const Failed(UndoFailure.network);
    }
  }
}

final pointsRepositoryProvider = Provider<PointsRepository>(
  (ref) => SupabasePointsRepository(ref.watch(supabaseClientProvider)),
);
