import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'apple_id.dart';
import 'children_repository.dart' show DataFailure;
import 'result.dart';
import 'supabase.dart';

// What a parent can erase for good (ADR 0019): the same database functions as the web app's
// accountRepository. Each call can be sent again if its answer was lost.

/// Why Éclo is still in the Apple account. [canceled]: the parent closed Apple's sheet. [network]:
/// worth another try. [refused]: it cannot be done from here.
enum RevokeFailure { canceled, network, refused }

abstract interface class AccountRepository {
  /// Deletes every child of the family with their points; the account and the family stay.
  Future<Result<void, DataFailure>> resetFamily();

  /// Deletes the parent's own account, and the family too when no other parent is left.
  Future<Result<void, DataFailure>> deleteAccount();

  /// Withdraws Éclo from the parent's Apple account, before deleting theirs (ADR 0038): Apple's
  /// sheet asks them, then the Edge Function `revoke-apple` tells Apple.
  Future<Result<void, RevokeFailure>> revokeApple();
}

class SupabaseAccountRepository implements AccountRepository {
  SupabaseAccountRepository(this._client, this._apple);

  final SupabaseClient _client;
  final AppleIds _apple;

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

  @override
  Future<Result<void, RevokeFailure>> revokeApple() async {
    try {
      final proof = await _apple.ask();
      await _client.functions.invoke('revoke-apple', body: {'code': proof.code});
      return const Ok(null);
    } on AppleFailure catch (failure) {
      return Failed(
        failure == AppleFailure.canceled ? RevokeFailure.canceled : RevokeFailure.refused,
      );
    } on FunctionException catch (error) {
      // 0: no answer; 502: the function could not reach Apple; 503, 504: Supabase is busy.
      final again = const {0, 502, 503, 504}.contains(error.status);
      return Failed(again ? RevokeFailure.network : RevokeFailure.refused);
    } catch (_) {
      return const Failed(RevokeFailure.network);
    }
  }
}

final accountRepositoryProvider = Provider<AccountRepository>(
  (ref) => SupabaseAccountRepository(ref.watch(supabaseClientProvider), PhoneAppleIds()),
);
