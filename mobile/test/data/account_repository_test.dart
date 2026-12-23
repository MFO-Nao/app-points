import 'dart:convert';

import 'package:eclo/data/account_repository.dart';
import 'package:eclo/data/apple_id.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/result.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

import '../support/fake_apple.dart';
import 'care_repositories_test.dart' show clientAnswering, json, raised;

void main() {
  test('a reset and a deletion call their database functions', () async {
    final (:client, :requests) = clientAnswering((r) => json(r, 200, null));
    final account = SupabaseAccountRepository(client, FakeApple());
    expect(await account.resetFamily(), isA<Ok<void, DataFailure>>());
    expect(await account.deleteAccount(), isA<Ok<void, DataFailure>>());
    expect(
      [for (final r in requests) r.url.path],
      ['/rest/v1/rpc/reset_family', '/rest/v1/rpc/delete_account'],
    );
    expect([for (final r in requests) r.method], ['POST', 'POST']);
  });

  test('an error of the database, or no answer, says which', () async {
    final refused = SupabaseAccountRepository(
      clientAnswering((r) => raised(r, 'no')).client,
      FakeApple(),
    );
    expect(((await refused.resetFamily()) as Failed).failure, DataFailure.unknown);
    final offline = SupabaseAccountRepository(
      clientAnswering((r) => throw http.ClientException('offline')).client,
      FakeApple(),
    );
    expect(((await offline.deleteAccount()) as Failed).failure, DataFailure.network);
  });

  test('withdrawing from Apple sends a fresh code to the Edge Function', () async {
    final (:client, :requests) = clientAnswering((r) => json(r, 200, {'revoked': true}));
    final account = SupabaseAccountRepository(client, FakeApple());
    expect(await account.revokeApple(), isA<Ok<void, RevokeFailure>>());
    expect(requests.single.url.path, '/functions/v1/revoke-apple');
    expect(jsonDecode(requests.single.body), {'code': 'apple-code'});
  });

  test('a withdrawal that failed says whether to try again', () async {
    Future<RevokeFailure> failure(
      http.Response Function(http.Request request) answer, {
      AppleFailure? apple,
    }) async {
      final account = SupabaseAccountRepository(
        clientAnswering(answer).client,
        FakeApple(failure: apple),
      );
      return (await account.revokeApple() as Failed<void, RevokeFailure>).failure;
    }

    for (final status in [502, 503, 504]) {
      expect(await failure((r) => json(r, status, {})), RevokeFailure.network);
    }
    expect(await failure((r) => throw http.ClientException('offline')), RevokeFailure.network);
    // Not deployed, no key, another Apple account, a code Apple refuses.
    for (final status in [404, 501, 409, 422]) {
      expect(await failure((r) => json(r, status, {})), RevokeFailure.refused);
    }
    expect(
      await failure((r) => json(r, 200, {}), apple: AppleFailure.canceled),
      RevokeFailure.canceled,
    );
    expect(
      await failure((r) => json(r, 200, {}), apple: AppleFailure.failed),
      RevokeFailure.refused,
    );
  });
}
