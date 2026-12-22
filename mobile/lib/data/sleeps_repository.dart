import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// Whether the creatures sleep (ADR 0028), kept in Supabase so both phones show the night: the same
// requests as the web app's sleepsRepository. A child has no row until their creature first goes to
// bed. No point moves.

/// A child's sleep as saved.
class Sleep {
  const Sleep({required this.childId, required this.asleep});
  final String childId;
  final bool asleep;
}

/// Going to bed can also be refused by the database: the child is no longer in the family.
enum SleepFailure { gone, network, unknown }

/// The messages the database raises about sleeps (supabase/migrations, sleeps).
const sleepRaised = {'child_gone': SleepFailure.gone};

abstract interface class SleepsRepository {
  /// The sleeps of the family's children.
  Future<Result<List<Sleep>, DataFailure>> listSleeps();

  /// Puts a child's creature to bed, or wakes it up. Doing it twice leaves it as asked.
  Future<Result<Sleep, SleepFailure>> setAsleep(String childId, bool asleep);

  /// Calls [onChange] when a creature of the family may have gone to bed or woken up, on any
  /// phone, and when the connection comes back. Returns how to stop.
  void Function() watchSleeps(String familyId, void Function() onChange);
}

const _columns = 'child_id, asleep, changed_at';
final _uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');

/// A row of `sleeps`, or null when it has another shape.
Sleep? sleepOf(Object? row) => switch (row) {
  {'child_id': final String childId, 'asleep': final bool asleep} when _uuid.hasMatch(childId) =>
    Sleep(childId: childId, asleep: asleep),
  _ => null,
};

class SupabaseSleepsRepository implements SleepsRepository {
  SupabaseSleepsRepository(this._client);
  final SupabaseClient _client;

  Future<Result<T, F>> _attempt<T, F>(
    Future<Result<T, F>> Function() request,
    Map<String, F> raised,
    F unknown,
    F network,
  ) async {
    try {
      return await request();
    } on PostgrestException catch (error) {
      return Failed(raised[error.message] ?? unknown);
    } catch (_) {
      return Failed(network);
    }
  }

  @override
  Future<Result<List<Sleep>, DataFailure>> listSleeps() => _attempt(
    () async {
      final rows = await _client.from('sleeps').select(_columns);
      final sleeps = <Sleep>[];
      for (final row in rows) {
        final sleep = sleepOf(row);
        if (sleep == null) return const Failed(DataFailure.unknown);
        sleeps.add(sleep);
      }
      return Ok(sleeps);
    },
    const {},
    DataFailure.unknown,
    DataFailure.network,
  );

  @override
  Future<Result<Sleep, SleepFailure>> setAsleep(String childId, bool asleep) => _attempt(
    () async {
      final row = await _client
          .rpc<Object?>('set_asleep', params: {'child': childId, 'asleep': asleep})
          .select(_columns)
          .single();
      return switch (sleepOf(row)) {
        final sleep? => Ok(sleep),
        null => const Failed(SleepFailure.unknown),
      };
    },
    sleepRaised,
    SleepFailure.unknown,
    SleepFailure.network,
  );

  @override
  void Function() watchSleeps(String familyId, void Function() onChange) {
    final ofFamily = PostgresChangeFilter(
      type: PostgresChangeFilterType.eq,
      column: 'family_id',
      value: familyId,
    );
    final channel = _client
        .channel('sleeps:$familyId')
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'sleeps',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'sleeps',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        .subscribe((status, _) {
          if (status == RealtimeSubscribeStatus.subscribed) onChange();
        });
    return () => _client.removeChannel(channel);
  }
}

final sleepsRepositoryProvider = Provider<SleepsRepository>(
  (ref) => SupabaseSleepsRepository(ref.watch(supabaseClientProvider)),
);
