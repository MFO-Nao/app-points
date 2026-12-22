import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config/game.dart';
import '../domain/gift.dart';
import '../domain/mission.dart';
import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// Missions the parents give the children of their family (ADR 0027): the same requests as the web
// app's missionsRepository. The database sets the family, the parent and the times: a mission ends
// `durationMinutes` after it was launched, on the database's clock.

/// What a parent asks a child: what to do, how many points it is worth, and how long it lasts.
class NewMission {
  const NewMission({required this.title, required this.points, required this.durationMinutes});
  final String title;
  final int points;
  final int durationMinutes;
}

/// A mission as saved, its state read from its times and its points (lib/domain/mission.dart).
class Mission implements Timed {
  const Mission({
    required this.id,
    required this.childId,
    required this.title,
    required this.points,
    required this.durationMinutes,
    required this.createdAt,
    required this.endsAt,
    required this.done,
  });
  @override
  final String id;
  final String childId;
  final String title;
  final int points;
  final int durationMinutes;
  @override
  final DateTime createdAt;
  @override
  final DateTime endsAt;
  @override
  final bool done;

  /// The same mission, done once its points are given.
  Mission completed() => Mission(
    id: id,
    childId: childId,
    title: title,
    points: points,
    durationMinutes: durationMinutes,
    createdAt: createdAt,
    endsAt: endsAt,
    done: true,
  );
}

/// Launching can also be refused by the database: the child has too many missions running.
enum LaunchFailure { tooMany, network, unknown }

/// Completing can also be refused by the database: the mission was already done, its time is over,
/// or it was withdrawn.
enum CompleteFailure { done, expired, gone, network, unknown }

/// Relaunching can also be refused by the database: the mission was done or closed, the other
/// phone relaunched it first, or the child has too many missions running.
enum RelaunchFailure { done, gone, running, tooMany, network, unknown }

/// The messages the database raises about missions (supabase/migrations, missions).
const launchRaised = {'too_many_missions': LaunchFailure.tooMany};
const completeRaised = {
  'mission_done': CompleteFailure.done,
  'mission_expired': CompleteFailure.expired,
  'mission_gone': CompleteFailure.gone,
};
const relaunchRaised = {
  'mission_done': RelaunchFailure.done,
  'mission_gone': RelaunchFailure.gone,
  'mission_running': RelaunchFailure.running,
  'too_many_missions': RelaunchFailure.tooMany,
};

/// How many missions a read returns at most: running ones are few, older ones are not needed.
const missionsReadLimit = 100;

abstract interface class MissionsRepository {
  /// The family's missions, the latest ending first.
  Future<Result<List<Mission>, DataFailure>> listMissions();

  /// Launches a mission for [childId]; it starts now, on the database's clock.
  Future<Result<Mission, LaunchFailure>> launchMission(String childId, NewMission mission);

  /// Gives a running mission's points, once, and returns how many.
  Future<Result<int, CompleteFailure>> completeMission(String id);

  /// Starts an expired mission again, the same, from now (on the database's clock).
  Future<Result<Mission, RelaunchFailure>> relaunchMission(String id);

  /// Withdraws (or closes) a mission; one already gone is withdrawn too. No point moves.
  Future<Result<void, DataFailure>> withdrawMission(String id);

  /// Calls [onChange] when the family's missions may have changed, on any phone, and when the
  /// connection comes back, as what happened meanwhile is not replayed. Returns how to stop.
  void Function() watchMissions(String familyId, void Function() onChange);
}

// The points that rewarded the mission, if any: one at most, as the database allows.
const _columns =
    'id, child_id, title, points, duration_minutes, created_at, ends_at, point_events(id)';
final _uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');

/// A row of `missions`, or null when it has another shape.
Mission? missionOf(Object? row) {
  if (row
      case {
        'id': final String id,
        'child_id': final String childId,
        'title': final String title,
        'points': final int points,
        'duration_minutes': final int durationMinutes,
        'created_at': final String createdAt,
        'ends_at': final String endsAt,
      }
      when _uuid.hasMatch(id) &&
          _uuid.hasMatch(childId) &&
          title.isNotEmpty &&
          points > 0 &&
          durationMinutes > 0) {
    final created = DateTime.tryParse(createdAt);
    final ends = DateTime.tryParse(endsAt);
    // PostgREST embeds a one-to-one relation as an object or null; a list is read the same way.
    final done = switch (row['point_events']) {
      null => false,
      {'id': String _} => true,
      final List<Object?> rewards => rewards.isNotEmpty,
      _ => null,
    };
    if (created != null && ends != null && done != null) {
      return Mission(
        id: id,
        childId: childId,
        title: title,
        points: points,
        durationMinutes: durationMinutes,
        createdAt: created,
        endsAt: ends,
        done: done,
      );
    }
  }
  return null;
}

class SupabaseMissionsRepository implements MissionsRepository {
  SupabaseMissionsRepository(this._client);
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

  Result<Mission, F> _mission<F>(Object? row, F unknown) => switch (missionOf(row)) {
    final mission? => Ok(mission),
    null => Failed(unknown),
  };

  @override
  Future<Result<List<Mission>, DataFailure>> listMissions() => _attempt(
    () async {
      // Row level security only returns the caller's family.
      final rows = await _client
          .from('missions')
          .select(_columns)
          .order('ends_at', ascending: false)
          .limit(missionsReadLimit);
      final missions = <Mission>[];
      for (final row in rows) {
        final mission = missionOf(row);
        if (mission == null) return const Failed(DataFailure.unknown);
        missions.add(mission);
      }
      return Ok(missions);
    },
    const {},
    DataFailure.unknown,
    DataFailure.network,
  );

  @override
  Future<Result<Mission, LaunchFailure>> launchMission(String childId, NewMission mission) async {
    // The sheet has already explained what is wrong: this is only a safety net.
    if (!isReason(mission.title) ||
        !isGiftPoints(mission.points, maxPointsPerGift) ||
        !missionDurationsMinutes.contains(mission.durationMinutes)) {
      return const Failed(LaunchFailure.unknown);
    }
    return _attempt(
      () async {
        final row = await _client
            .from('missions')
            .insert({
              'child_id': childId,
              'title': normalizeReason(mission.title),
              'points': mission.points,
              'duration_minutes': mission.durationMinutes,
            })
            .select(_columns)
            .single();
        return _mission(row, LaunchFailure.unknown);
      },
      launchRaised,
      LaunchFailure.unknown,
      LaunchFailure.network,
    );
  }

  @override
  Future<Result<int, CompleteFailure>> completeMission(String id) => _attempt(
    () async {
      // The database finds the child, the points and the title: the app only names the mission.
      final row = await _client
          .rpc<Object?>('complete_mission', params: {'mission': id})
          .select('id, points')
          .single();
      return switch (row) {
        {'points': final int points} when points > 0 => Ok(points),
        _ => const Failed(CompleteFailure.unknown),
      };
    },
    completeRaised,
    CompleteFailure.unknown,
    CompleteFailure.network,
  );

  @override
  Future<Result<Mission, RelaunchFailure>> relaunchMission(String id) => _attempt(
    () async {
      final row = await _client
          .rpc<Object?>('relaunch_mission', params: {'mission': id})
          .select(_columns)
          .single();
      return _mission(row, RelaunchFailure.unknown);
    },
    relaunchRaised,
    RelaunchFailure.unknown,
    RelaunchFailure.network,
  );

  @override
  Future<Result<void, DataFailure>> withdrawMission(String id) => _attempt(
    () async {
      // Nothing deleted means another phone withdrew it first: it is gone all the same.
      await _client.from('missions').delete().eq('id', id);
      return const Ok(null);
    },
    const {},
    DataFailure.unknown,
    DataFailure.network,
  );

  @override
  void Function() watchMissions(String familyId, void Function() onChange) {
    // Realtime applies row level security to new missions; the filter only spares other families'
    // traffic. Withdrawn missions and undone points carry nothing but their id, and Realtime
    // cannot filter them by family: they only lead to a fresh read of this family's missions.
    final ofFamily = PostgresChangeFilter(
      type: PostgresChangeFilterType.eq,
      column: 'family_id',
      value: familyId,
    );
    final channel = _client
        .channel('missions:$familyId')
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'missions',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        // A mission relaunched on the other phone.
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'missions',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.delete,
          schema: 'public',
          table: 'missions',
          callback: (_) => onChange(),
        )
        // A mission is done while points refer to it: new and undone points may change that.
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'point_events',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        .onPostgresChanges(
          event: PostgresChangeEvent.delete,
          schema: 'public',
          table: 'point_events',
          callback: (_) => onChange(),
        )
        .subscribe((status, _) {
          if (status == RealtimeSubscribeStatus.subscribed) onChange();
        });
    return () => _client.removeChannel(channel);
  }
}

final missionsRepositoryProvider = Provider<MissionsRepository>(
  (ref) => SupabaseMissionsRepository(ref.watch(supabaseClientProvider)),
);
