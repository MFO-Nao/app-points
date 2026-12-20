import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../domain/family.dart';
import 'result.dart';
import 'supabase.dart';

// The signed-in parent's family: create it, join it with a code, read it back. The same requests
// and SQL functions as the web app's familyRepository.

class Family {
  const Family({required this.id, required this.code, required this.parentCount});

  final String id;
  final String code;
  final int parentCount;
}

/// What can go wrong, in terms the screen can explain.
enum FamilyFailure {
  invalidCode,
  notFound,
  full,
  alreadyInFamily,
  tooManyAttempts,
  network,
  unknown,
}

typedef FamilyResult<T> = Result<T, FamilyFailure>;

abstract interface class FamilyRepository {
  /// The parent's family, or null when they have none yet.
  Future<FamilyResult<Family?>> loadMyFamily();
  Future<FamilyResult<Family>> createFamily();
  Future<FamilyResult<Family>> joinFamily(String code);
}

/// The messages create_family and join_family raise (supabase/migrations).
const familyRaised = {
  'family_full': FamilyFailure.full,
  'already_in_family': FamilyFailure.alreadyInFamily,
  'too_many_attempts': FamilyFailure.tooManyAttempts,
};

/// [error] in terms of [FamilyFailure]: a request that got no answer is a network failure.
FamilyFailure familyFailureOf(Object error) => error is PostgrestException
    ? familyRaised[error.message] ?? FamilyFailure.unknown
    : FamilyFailure.network;

final _uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');

/// A row of `families` with its parent count, or null when it has another shape.
Family? familyOf(Object? row) {
  if (row
      case {
        'id': final String id,
        'code': final String code,
        'family_members': final List<Object?> members,
      }
      when _uuid.hasMatch(id) && isFamilyCode(code) && code == normalizeFamilyCode(code)) {
    final count = switch (members) {
      [] => 0,
      [{'count': final int count}, ...] when count >= 0 => count,
      _ => null,
    };
    if (count != null) return Family(id: id, code: code, parentCount: count);
  }
  return null;
}

class SupabaseFamilyRepository implements FamilyRepository {
  SupabaseFamilyRepository(this._client);

  final SupabaseClient _client;

  Future<FamilyResult<T>> _attempt<T>(Future<FamilyResult<T>> Function() request) async {
    try {
      return await request();
    } catch (error) {
      return Failed(familyFailureOf(error));
    }
  }

  @override
  Future<FamilyResult<Family?>> loadMyFamily() => _attempt(() async {
    final row = await _client
        .from('families')
        .select('id, code, family_members(count)')
        .maybeSingle();
    if (row == null) return const Ok(null);
    final family = familyOf(row);
    return family == null ? const Failed(FamilyFailure.unknown) : Ok(family);
  });

  /// Runs a family function, then reads the family back to count its parents.
  Future<FamilyResult<Family>> _callThenLoad(String function, [Map<String, String>? params]) =>
      _attempt(() async {
        final joined = await _client.rpc<Object?>(function, params: params);
        // An unknown code answers an empty family rather than an error (abuse_limits migration).
        if (joined case {'id': final String id} when _uuid.hasMatch(id)) {
          return switch (await loadMyFamily()) {
            Ok(value: final Family family) => Ok(family),
            Ok() => const Failed(FamilyFailure.unknown),
            Failed(:final failure) => Failed(failure),
          };
        }
        return const Failed(FamilyFailure.notFound);
      });

  @override
  Future<FamilyResult<Family>> createFamily() => _callThenLoad('create_family');

  @override
  Future<FamilyResult<Family>> joinFamily(String code) async {
    if (!isFamilyCode(code)) return const Failed(FamilyFailure.invalidCode);
    return _callThenLoad('join_family', {'family_code': normalizeFamilyCode(code)});
  }
}

final familyRepositoryProvider = Provider<FamilyRepository>(
  (ref) => SupabaseFamilyRepository(ref.watch(supabaseClientProvider)),
);
