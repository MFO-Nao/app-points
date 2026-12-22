import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// What a parent can erase for good (ADR 0019): the same database functions as the web app's
// accountRepository. Each call can be sent again if its answer was lost.

abstract interface class AccountRepository {
  /// Deletes every child of the family with their points; the account and the family stay.
  Future<Result<void, DataFailure>> resetFamily();

  /// Deletes the parent's own account, and the family too when no other parent is left.
  Future<Result<void, DataFailure>> deleteAccount();
}

class SupabaseAccountRepository implements AccountRepository {
  SupabaseAccountRepository(this._client);

  final SupabaseClient _client;

  Future<Result<void, DataFailure>> _erase(String function) async {
    try {
      await _client.rpc<void>(function);
      return const Ok(null);
    } on PostgrestException {
      return const Failed(DataFailure.unknown);
    } catch (_) {
      return const Failed(DataFailure.network);
    }
  }

  @override
  Future<Result<void, DataFailure>> resetFamily() => _erase('reset_family');

  @override
  Future<Result<void, DataFailure>> deleteAccount() => _erase('delete_account');
}

final accountRepositoryProvider = Provider<AccountRepository>(
  (ref) => SupabaseAccountRepository(ref.watch(supabaseClientProvider)),
);
