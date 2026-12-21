import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config/game.dart';
import '../domain/gift.dart';
import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// Points given to the family's children: the same request as the web app's pointsRepository. Points
// only add up (ADR 0009); the totals are read with the children (children_repository.dart).

/// What a parent gives a child: how many points, and why.
class Gift {
  const Gift({required this.points, required this.reason});
  final int points;
  final String reason;
}

abstract interface class PointsRepository {
  /// Gives [gift] to the child [childId]. Nothing is saved when it fails.
  Future<Result<void, DataFailure>> givePoints(String childId, Gift gift);
}

class SupabasePointsRepository implements PointsRepository {
  SupabasePointsRepository(this._client);
  final SupabaseClient _client;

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
}

final pointsRepositoryProvider = Provider<PointsRepository>(
  (ref) => SupabasePointsRepository(ref.watch(supabaseClientProvider)),
);
