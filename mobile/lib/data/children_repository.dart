import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config/game.dart';
import '../config/game.dart' as game show accessories;
import '../domain/child.dart';
import 'result.dart';
import 'supabase.dart';

// The family's children and their totals, and a new child: the same requests as the web app's
// childrenRepository and pointsRepository, with row level security keeping each family's own.

class Child {
  const Child({
    required this.id,
    required this.firstName,
    required this.species,
    required this.palette,
    this.accessories = const [],
  });
  final String id;
  final String firstName;
  final Species species;
  final Palette palette;

  /// The accessories chosen to wear, by id (the unlocked ones are derived from the total).
  final List<String> accessories;

  /// The same child, with [accessories] chosen instead.
  Child dressed(List<String> accessories) => Child(
    id: id,
    firstName: firstName,
    species: species,
    palette: palette,
    accessories: accessories,
  );
}

/// A request that failed: no answer, or an answer the app cannot use.
enum DataFailure { network, unknown }

enum NewChildFailure { invalidFirstName, tooManyChildren, network, unknown }

abstract interface class ChildrenRepository {
  /// The family's children, the oldest first.
  Future<Result<List<Child>, DataFailure>> listChildren();

  /// Each child's total of points, by child id. A child without points is missing.
  Future<Result<Map<String, int>, DataFailure>> listTotals();

  Future<Result<Child, NewChildFailure>> addChild({
    required String firstName,
    required Species species,
    required Palette palette,
  });

  /// Saves the accessories [childId] chooses to wear (ADR 0013). Unknown ids are left out.
  Future<Result<void, DataFailure>> dress(String childId, List<String> accessories);

  /// Calls [onChange] when the family's children or points change on another phone, and when the
  /// connection comes back, as what happened meanwhile is not replayed. Returns how to stop.
  void Function() watchFamily(String familyId, void Function() onChange);
}

/// The messages the database raises when adding a child (supabase/migrations, abuse_limits).
const childrenRaised = {'too_many_children': NewChildFailure.tooManyChildren};

const _columns = 'id, first_name, color, species, accessories';
final _uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');

T? _byId<T>(List<T> list, String Function(T) id, Object? value) {
  for (final item in list) {
    if (id(item) == value) return item;
  }
  return null;
}

/// A row of `children`, or null when it has another shape or values the game does not know.
Child? childOf(Object? row) {
  if (row
      case {
        'id': final String id,
        'first_name': final String firstName,
        'color': final String color,
        'species': final String speciesId,
      }
      when _uuid.hasMatch(id) && isFirstName(firstName)) {
    final palette = _byId(palettes, (p) => p.id, color);
    final kind = _byId(species, (s) => s.id, speciesId);
    final worn = switch (row['accessories']) {
      null => const <String>[],
      final List<Object?> ids => [
        for (final id in ids)
          if (id is String && _byId(accessories, (a) => a.id, id) != null) id,
      ],
      _ => null,
    };
    if (palette != null && kind != null && worn != null) {
      return Child(
        id: id,
        firstName: firstName,
        species: kind,
        palette: palette,
        accessories: worn,
      );
    }
  }
  return null;
}

/// Rows of `child_points` as totals by child id, or null when one has another shape.
Map<String, int>? totalsOf(Object? rows) {
  if (rows is! List<Object?>) return null;
  final totals = <String, int>{};
  for (final row in rows) {
    if (row case {'child_id': final String id, 'total': final int total} when total >= 0) {
      totals[id] = total;
    } else {
      return null;
    }
  }
  return totals;
}

class SupabaseChildrenRepository implements ChildrenRepository {
  SupabaseChildrenRepository(this._client);
  final SupabaseClient _client;

  Future<Result<T, F>> _attempt<T, F>(
    Future<Result<T, F>> Function() request,
    F Function(Object error) failureOf,
  ) async {
    try {
      return await request();
    } catch (error) {
      return Failed(failureOf(error));
    }
  }

  static DataFailure _dataFailure(Object error) =>
      error is PostgrestException ? DataFailure.unknown : DataFailure.network;

  @override
  Future<Result<List<Child>, DataFailure>> listChildren() => _attempt(() async {
    final rows = await _client
        .from('children')
        .select(_columns)
        .order('created_at', ascending: true);
    final children = rows.map(childOf).toList();
    if (children.contains(null)) return const Failed(DataFailure.unknown);
    return Ok(children.cast<Child>());
  }, _dataFailure);

  @override
  Future<Result<Map<String, int>, DataFailure>> listTotals() => _attempt(() async {
    final totals = totalsOf(await _client.from('child_points').select('child_id, total'));
    return totals == null ? const Failed(DataFailure.unknown) : Ok(totals);
  }, _dataFailure);

  @override
  Future<Result<Child, NewChildFailure>> addChild({
    required String firstName,
    required Species species,
    required Palette palette,
  }) async {
    if (!isFirstName(firstName)) return const Failed(NewChildFailure.invalidFirstName);
    return _attempt(
      () async {
        // The family is filled in by the database.
        final row = await _client
            .from('children')
            .insert({
              'first_name': normalizeFirstName(firstName),
              'color': palette.id,
              'species': species.id,
            })
            .select(_columns)
            .single();
        final child = childOf(row);
        return child == null ? const Failed(NewChildFailure.unknown) : Ok(child);
      },
      (error) => error is PostgrestException
          ? childrenRaised[error.message] ?? NewChildFailure.unknown
          : NewChildFailure.network,
    );
  }

  @override
  Future<Result<void, DataFailure>> dress(String childId, List<String> accessories) =>
      _attempt(() async {
        final known = {for (final accessory in game.accessories) accessory.id};
        // Row level security only lets a parent change this column, for their own children.
        await _client
            .from('children')
            .update({
              'accessories': [
                for (final id in accessories)
                  if (known.contains(id)) id,
              ],
            })
            .eq('id', childId);
        return const Ok(null);
      }, _dataFailure);

  @override
  void Function() watchFamily(String familyId, void Function() onChange) {
    // Realtime applies row level security to new rows; the filters only spare other families'
    // traffic. Undone points carry nothing but their id and cannot be filtered by family: they
    // only lead to a fresh read of this family's points.
    final ofFamily = PostgresChangeFilter(
      type: PostgresChangeFilterType.eq,
      column: 'family_id',
      value: familyId,
    );
    final channel = _client
        .channel('family:$familyId')
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'children',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        // An outfit chosen on the other phone.
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'children',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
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

final childrenRepositoryProvider = Provider<ChildrenRepository>(
  (ref) => SupabaseChildrenRepository(ref.watch(supabaseClientProvider)),
);
