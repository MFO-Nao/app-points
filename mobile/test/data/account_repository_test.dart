import 'package:eclo/data/account_repository.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/result.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

import 'care_repositories_test.dart' show clientAnswering, json, raised;

void main() {
  test('a reset and a deletion call their database functions', () async {
    final (:client, :requests) = clientAnswering((r) => json(r, 200, null));
    final account = SupabaseAccountRepository(client);
    expect(await account.resetFamily(), isA<Ok<void, DataFailure>>());
    expect(await account.deleteAccount(), isA<Ok<void, DataFailure>>());
    expect(
      [for (final r in requests) r.url.path],
      ['/rest/v1/rpc/reset_family', '/rest/v1/rpc/delete_account'],
    );
    expect([for (final r in requests) r.method], ['POST', 'POST']);
  });

  test('an error of the database, or no answer, says which', () async {
    final refused = SupabaseAccountRepository(clientAnswering((r) => raised(r, 'no')).client);
    expect(((await refused.resetFamily()) as Failed).failure, DataFailure.unknown);
    final offline = SupabaseAccountRepository(
      clientAnswering((r) => throw http.ClientException('offline')).client,
    );
    expect(((await offline.deleteAccount()) as Failed).failure, DataFailure.network);
  });
}
