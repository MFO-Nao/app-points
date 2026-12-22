import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config/game.dart';
import '../domain/meal.dart';
import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// The meals the children give their creatures (ADR 0028, 0030): the same requests as the web app's
// mealsRepository. The database sets the family, the parent and the time, and gives the care point
// with the meal or the cleaning, in the same operation.

/// A meal as saved: when it was eaten, and whether its poop was cleaned.
class Meal implements Digested {
  const Meal({
    required this.id,
    required this.childId,
    required this.eatenAt,
    required this.cleaned,
  });
  @override
  final String id;
  @override
  final String childId;
  @override
  final DateTime eatenAt;
  @override
  final bool cleaned;
}

/// Feeding can also be refused by the database: the creature is still full (the other phone fed it
/// first), or the child is no longer in the family.
enum FeedFailure { full, gone, network, unknown }

/// Cleaning can also be refused by the database: the poop was already cleaned (on the other phone),
/// or its meal is gone with its child.
enum CleanFailure { cleaned, gone, network, unknown }

/// The messages the database raises about meals (supabase/migrations, meals).
const feedRaised = {'still_full': FeedFailure.full, 'child_gone': FeedFailure.gone};
const cleanRaised = {'poop_cleaned': CleanFailure.cleaned, 'meal_gone': CleanFailure.gone};

/// How many meals a read returns at most: only the latest ones matter.
const mealsReadLimit = 100;

abstract interface class MealsRepository {
  /// The family's latest meals, the latest first.
  Future<Result<List<Meal>, DataFailure>> listMeals();

  /// Feeds a child's creature now, on the database's clock, unless it is still full; the care
  /// point comes with it.
  Future<Result<Meal, FeedFailure>> feed(String childId);

  /// Cleans the poop of a meal, once; the care point comes with it.
  Future<Result<Meal, CleanFailure>> cleanPoop(String mealId);

  /// Calls [onChange] when the family's meals may have changed (given or cleaned), on any phone,
  /// and when the connection comes back. Returns how to stop.
  void Function() watchMeals(String familyId, void Function() onChange);
}

const _columns = 'id, child_id, eaten_at, cleaned_at';
final _uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');

/// A row of `meals`, or null when it has another shape.
Meal? mealOf(Object? row) {
  if (row
      case {
        'id': final String id,
        'child_id': final String childId,
        'eaten_at': final String eatenAt,
        'cleaned_at': final String? cleanedAt,
      }
      when _uuid.hasMatch(id) && _uuid.hasMatch(childId)) {
    final eaten = DateTime.tryParse(eatenAt);
    if (eaten == null || (cleanedAt != null && DateTime.tryParse(cleanedAt) == null)) return null;
    return Meal(id: id, childId: childId, eatenAt: eaten, cleaned: cleanedAt != null);
  }
  return null;
}

class SupabaseMealsRepository implements MealsRepository {
  SupabaseMealsRepository(this._client);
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

  Result<Meal, F> _meal<F>(Object? row, F unknown) => switch (mealOf(row)) {
    final meal? => Ok(meal),
    null => Failed(unknown),
  };

  @override
  Future<Result<List<Meal>, DataFailure>> listMeals() => _attempt(
    () async {
      // Row level security only returns the caller's family.
      final rows = await _client
          .from('meals')
          .select(_columns)
          .order('eaten_at', ascending: false)
          .limit(mealsReadLimit);
      final meals = <Meal>[];
      for (final row in rows) {
        final meal = mealOf(row);
        if (meal == null) return const Failed(DataFailure.unknown);
        meals.add(meal);
      }
      return Ok(meals);
    },
    const {},
    DataFailure.unknown,
    DataFailure.network,
  );

  @override
  Future<Result<Meal, FeedFailure>> feed(String childId) => _attempt(
    () async {
      final row = await _client
          .rpc<Object?>(
            'feed',
            params: {'child': childId, 'full_minutes': mealFullMinutes, 'care_points': carePoints},
          )
          .select(_columns)
          .single();
      return _meal(row, FeedFailure.unknown);
    },
    feedRaised,
    FeedFailure.unknown,
    FeedFailure.network,
  );

  @override
  Future<Result<Meal, CleanFailure>> cleanPoop(String mealId) => _attempt(
    () async {
      final row = await _client
          .rpc<Object?>('clean_poop', params: {'meal': mealId, 'care_points': carePoints})
          .select(_columns)
          .single();
      return _meal(row, CleanFailure.unknown);
    },
    cleanRaised,
    CleanFailure.unknown,
    CleanFailure.network,
  );

  @override
  void Function() watchMeals(String familyId, void Function() onChange) {
    // Realtime applies row level security; the filter only spares other families' traffic.
    final ofFamily = PostgresChangeFilter(
      type: PostgresChangeFilterType.eq,
      column: 'family_id',
      value: familyId,
    );
    final channel = _client
        .channel('meals:$familyId')
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'meals',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        // A poop cleaned on the other phone.
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'meals',
          filter: ofFamily,
          callback: (_) => onChange(),
        )
        .subscribe((status, _) {
          if (status == RealtimeSubscribeStatus.subscribed) onChange();
        });
    return () => _client.removeChannel(channel);
  }
}

final mealsRepositoryProvider = Provider<MealsRepository>(
  (ref) => SupabaseMealsRepository(ref.watch(supabaseClientProvider)),
);
