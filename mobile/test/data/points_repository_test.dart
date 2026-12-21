import 'dart:convert';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/points_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/supabase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const childId = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

({SupabasePointsRepository repository, List<http.Request> requests}) repositoryAnswering(
  http.Response Function(http.Request request) answer,
) {
  final requests = <http.Request>[];
  final client = SupabaseClient(
    'https://test.supabase.co',
    'anon',
    httpClient: MockClient((request) async {
      requests.add(request);
      return answer(request);
    }),
    authOptions: const AuthClientOptions(autoRefreshToken: false),
    postgrestOptions: postgrestOptions,
  );
  return (repository: SupabasePointsRepository(client), requests: requests);
}

http.Response created(http.Request request) => http.Response('', 201, request: request);

void main() {
  test('sends the child, the points and the normalized reason, never the family', () async {
    final (:repository, :requests) = repositoryAnswering(created);
    final result = await repository.givePoints(
      childId,
      const Gift(points: 5, reason: '  a mis   la table '),
    );
    expect(result, isA<Ok<void, DataFailure>>());
    expect(requests.single.method, 'POST');
    expect(requests.single.url.path, endsWith('/point_events'));
    expect(jsonDecode(requests.single.body), {
      'child_id': childId,
      'points': 5,
      'reason': 'a mis la table',
    });
  });

  test('refuses a gift out of the rules without asking the server', () async {
    final (:repository, :requests) = repositoryAnswering(created);
    for (final gift in const [
      Gift(points: 0, reason: 'a mis la table'),
      Gift(points: maxPointsPerGift + 1, reason: 'a mis la table'),
      Gift(points: 5, reason: '  '),
    ]) {
      final result = await repository.givePoints(childId, gift);
      expect((result as Failed<void, DataFailure>).failure, DataFailure.unknown);
    }
    expect(requests, isEmpty);
  });

  test('tells a refusal of the server from a missing connection', () async {
    Future<DataFailure> failureWhen(http.Response Function(http.Request) answer) async {
      final (:repository, requests: _) = repositoryAnswering(answer);
      final result = await repository.givePoints(childId, const Gift(points: 1, reason: 'merci'));
      return (result as Failed<void, DataFailure>).failure;
    }

    expect(
      await failureWhen(
        (request) => http.Response(
          jsonEncode({'message': 'denied', 'code': '42501'}),
          403,
          request: request,
          headers: {'content-type': 'application/json'},
        ),
      ),
      DataFailure.unknown,
    );
    expect(await failureWhen((_) => throw http.ClientException('offline')), DataFailure.network);
  });
}
