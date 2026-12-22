import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config/game.dart';
import '../domain/gift.dart';
import '../domain/routine.dart';
import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// The routines the parents prepare for the children of their family (ADR 0032): the same requests
// as the web app's routinesRepository. The database sets the family, the parent and the times, and
// gives a routine's points with its last gesture ticked, once a day.

/// What a routine is: its name, picture, things to do, points, days and hours.
class RoutineDraft {
  const RoutineDraft({
    required this.name,
    required this.icon,
    required this.tasks,
    required this.points,
    required this.days,
    required this.startsMinutes,
    required this.endsMinutes,
  });

  final String name;

  /// One of routineIcons.
  final String icon;
  final List<String> tasks;
  final int points;

  /// Bits, Monday first (lib/domain/routine.dart).
  final int days;

  /// Minutes from midnight.
  final int startsMinutes;
  final int endsMinutes;
}

/// A routine as saved, for a child.
class Routine extends RoutineDraft implements RoutineShape {
  const Routine({
    required this.id,
    required this.childId,
    required super.name,
    required super.icon,
    required super.tasks,
    required super.points,
    required super.days,
    required super.startsMinutes,
    required super.endsMinutes,
  });

  @override
  final String id;
  final String childId;
}

/// Saving can also be refused: the child has too many routines, or the routine was deleted on the
/// other phone.
enum SaveFailure { tooMany, gone, network, unknown }

/// Ticking can also be refused: the routine or the gesture is gone.
enum TickFailure { gone, network, unknown }

/// Unticking can also be refused: the routine is finished, its points given.
enum UntickFailure { done, network, unknown }

/// The messages the database raises about routines (supabase/migrations, routines).
const saveRaised = {
  'too_many_routines': SaveFailure.tooMany,
  // The form already checks each thing to do: only a direct call meets this one.
  'routine_task_invalid': SaveFailure.unknown,
  'routine_tick_gone': SaveFailure.gone,
  'routine_tick_day': SaveFailure.unknown,
};
const tickRaised = {'routine_tick_gone': TickFailure.gone, 'routine_tick_day': TickFailure.unknown};
const untickRaised = {'routine_done': UntickFailure.done};

abstract interface class RoutinesRepository {
  /// The family's routines, the earliest first.
  Future<Result<List<Routine>, DataFailure>> listRoutines();

  Future<Result<Routine, SaveFailure>> addRoutine(String childId, RoutineDraft routine);

  /// Changes a routine; one deleted meanwhile on the other phone is « gone ».
  Future<Result<Routine, SaveFailure>> updateRoutine(String id, RoutineDraft routine);

  /// Deletes a routine; one already gone is deleted too. No point moves.
  Future<Result<void, DataFailure>> deleteRoutine(String id);

  /// The family's ticks: the database keeps those of the last days only.
  Future<Result<List<Tick>, DataFailure>> listTicks();

  /// Ticks a gesture; one the other phone ticked first is ticked all the same. The last one
  /// finishes the routine: the points it gave come back, once a day, else null.
  Future<Result<int?, TickFailure>> tick(Tick tick);

  /// Unticks a gesture; one already unticked is unticked all the same.
  Future<Result<void, UntickFailure>> untick(Tick tick);

  /// Calls [onChange] when the family's routines or ticks may have changed, on any phone, and when
  /// the connection comes back, as what happened meanwhile is not replayed. Returns how to stop.
  void Function() watchRoutines(String familyId, void Function() onChange);
}

const _columns = 'id, child_id, name, icon, tasks, points, days, starts_minutes, ends_minutes';
final _uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
final _day = RegExp(r'^\d{4}-\d{2}-\d{2}$');
final _icons = {for (final icon in routineIcons) icon.id};

/// A row of `routines`, or null when it has another shape.
Routine? routineOf(Object? row) {
  if (row
      case {
        'id': final String id,
        'child_id': final String childId,
        'name': final String name,
        'icon': final String icon,
        'tasks': final List<Object?> tasks,
        'points': final int points,
        'days': final int days,
        'starts_minutes': final int starts,
        'ends_minutes': final int ends,
      }
      when _uuid.hasMatch(id) &&
          _uuid.hasMatch(childId) &&
          name.isNotEmpty &&
          _icons.contains(icon) &&
          tasks.isNotEmpty &&
          tasks.every((task) => task is String && task.isNotEmpty) &&
          points > 0 &&
          isDays(days) &&
          starts >= 0 &&
          ends > starts) {
    return Routine(
      id: id,
      childId: childId,
      name: name,
      icon: icon,
      tasks: tasks.cast<String>(),
      points: points,
      days: days,
      startsMinutes: starts,
      endsMinutes: ends,
    );
  }
  return null;
}

/// A row of `routine_ticks`, or null when it has another shape.
Tick? tickOf(Object? row) => switch (row) {
  {'routine_id': final String routineId, 'day': final String day, 'task_index': final int taskIndex}
      when _uuid.hasMatch(routineId) && _day.hasMatch(day) && taskIndex >= 0 =>
    (routineId: routineId, day: day, taskIndex: taskIndex),
  _ => null,
};

/// True when the form let through only what the game allows: the database checks the rest.
bool isDraft(RoutineDraft routine) =>
    isRoutineName(routine.name) &&
    _icons.contains(routine.icon) &&
    areRoutineTasks(routine.tasks, maxRoutineTasks) &&
    isGiftPoints(routine.points, maxPointsPerGift) &&
    isDays(routine.days) &&
    isWindow(routine.startsMinutes, routine.endsMinutes);

Map<String, Object?> _row(RoutineDraft routine) => {
  'name': normalizeText(routine.name),
  'icon': routine.icon,
  'tasks': [for (final task in routine.tasks) normalizeText(task)],
  'points': routine.points,
  'days': routine.days,
  'starts_minutes': routine.startsMinutes,
  'ends_minutes': routine.endsMinutes,
};

class SupabaseRoutinesRepository implements RoutinesRepository {
  SupabaseRoutinesRepository(this._client);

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

  Future<Result<List<T>, DataFailure>> _list<T>(
    Future<List<Map<String, dynamic>>> Function() read,
    T? Function(Object? row) parse,
  ) => _attempt(
    () async {
      final items = <T>[];
      for (final row in await read()) {
        final item = parse(row);
        if (item == null) return const Failed(DataFailure.unknown);
        items.add(item);
      }
      return Ok(items);
    },
    const {},
    DataFailure.unknown,
    DataFailure.network,
  );

  @override
  Future<Result<List<Routine>, DataFailure>> listRoutines() => _list(
    // Row level security only returns the caller's family.
    () => _client.from('routines').select(_columns).order('created_at', ascending: true),
    routineOf,
  );

  @override
  Future<Result<Routine, SaveFailure>> addRoutine(String childId, RoutineDraft routine) async {
    // The form has already explained what is wrong: this is only a safety net.
    if (!isDraft(routine)) return const Failed(SaveFailure.unknown);
    return _attempt(
      () async {
        final row = await _client
            .from('routines')
            .insert({'child_id': childId, ..._row(routine)})
            .select(_columns)
            .single();
        return switch (routineOf(row)) {
          final saved? => Ok(saved),
          null => const Failed(SaveFailure.unknown),
        };
      },
      saveRaised,
      SaveFailure.unknown,
      SaveFailure.network,
    );
  }

  @override
  Future<Result<Routine, SaveFailure>> updateRoutine(String id, RoutineDraft routine) async {
    if (!isDraft(routine)) return const Failed(SaveFailure.unknown);
    return _attempt(
      () async {
        final rows = await _client
            .from('routines')
            .update(_row(routine))
            .eq('id', id)
            .select(_columns);
        // Nothing changed means the other phone deleted it first.
        if (rows.isEmpty) return const Failed(SaveFailure.gone);
        return switch (routineOf(rows.first)) {
          final saved? => Ok(saved),
          null => const Failed(SaveFailure.unknown),
        };
      },
      saveRaised,
      SaveFailure.unknown,
      SaveFailure.network,
    );
  }

  @override
  Future<Result<void, DataFailure>> deleteRoutine(String id) => _attempt(
    () async {
      // Nothing deleted means another phone deleted it first: it is gone all the same.
      await _client.from('routines').delete().eq('id', id);
      return const Ok(null);
    },
    const {},
    DataFailure.unknown,
    DataFailure.network,
  );

  @override
  Future<Result<List<Tick>, DataFailure>> listTicks() =>
      _list(() => _client.from('routine_ticks').select('routine_id, day, task_index'), tickOf);

  @override
  Future<Result<int?, TickFailure>> tick(Tick tick) => _attempt(
    () async {
      // The database finds the points and the name: the app only names the gesture.
      final rows = await _client
          .rpc<List<dynamic>>(
            'tick_routine',
            params: {'routine': tick.routineId, 'day': tick.day, 'task': tick.taskIndex},
          )
          .select('id, points');
      return switch (rows) {
        [] => const Ok(null),
        [{'points': final int points}] when points > 0 => Ok(points),
        _ => const Failed(TickFailure.unknown),
      };
    },
    tickRaised,
    TickFailure.unknown,
    TickFailure.network,
  );

  @override
  Future<Result<void, UntickFailure>> untick(Tick tick) => _attempt(
    () async {
      await _client
          .from('routine_ticks')
          .delete()
          .eq('routine_id', tick.routineId)
          .eq('day', tick.day)
          .eq('task_index', tick.taskIndex);
      return const Ok(null);
    },
    untickRaised,
    UntickFailure.unknown,
    UntickFailure.network,
  );

  @override
  void Function() watchRoutines(String familyId, void Function() onChange) {
    // Realtime applies row level security; the filter only spares other families' traffic.
    // Deleted rows carry nothing but their keys: they only lead to a fresh read.
    final ofFamily = PostgresChangeFilter(
      type: PostgresChangeFilterType.eq,
      column: 'family_id',
      value: familyId,
    );
    final channel = _client.channel('routines:$familyId');
    for (final table in ['routines', 'routine_ticks']) {
      channel
        ..onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: table,
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        ..onPostgresChanges(
          event: PostgresChangeEvent.delete,
          schema: 'public',
          table: table,
          callback: (_) => onChange(),
        );
    }
    channel
      ..onPostgresChanges(
        event: PostgresChangeEvent.update,
        schema: 'public',
        table: 'routines',
        filter: ofFamily,
        callback: (_) => onChange(),
      )
      ..subscribe((status, _) {
        // Changes made while the connection was down are not replayed: read again once it is up.
        if (status == RealtimeSubscribeStatus.subscribed) onChange();
      });
    return () => _client.removeChannel(channel);
  }
}

final routinesRepositoryProvider = Provider<RoutinesRepository>(
  (ref) => SupabaseRoutinesRepository(ref.watch(supabaseClientProvider)),
);
