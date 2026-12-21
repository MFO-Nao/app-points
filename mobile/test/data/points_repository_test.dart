import 'dart:convert';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/points_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/supabase.dart';
import 'package:eclo/domain/history.dart';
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
  historyAndUndo();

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

const me = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';

Map<String, Object?> row(int n, {String? by = me, String? reason = 'merci', int points = 5}) => {
  'id': '00000000-0000-4000-8000-${n.toString().padLeft(12, '0')}',
  'child_id': childId,
  'category_id': 'free',
  'reason': reason,
  'points': points,
  'given_by': by,
  'given_at': '2026-12-09T14:${(n % 60).toString().padLeft(2, '0')}:00+00:00',
};

http.Response json(http.Request request, Object body, [int status = 200]) => http.Response(
  jsonEncode(body),
  status,
  request: request,
  headers: {'content-type': 'application/json'},
);

({SupabasePointsRepository repository, List<http.Request> requests}) signedInAnswering(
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
  return (repository: SupabasePointsRepository(client, me: () => me), requests: requests);
}

void historyAndUndo() {
  group('listHistory', () {
    test('reads one page of the child, newest first, and tells who gave each point', () async {
      final (:repository, :requests) = signedInAnswering(
        (request) => json(request, [row(3), row(2, by: other), row(1, by: null, reason: null)]),
      );
      final result = await repository.listHistory(childId, 1);
      final page = (result as Ok<HistoryPage, DataFailure>).value;
      expect(page.hasMore, isFalse);
      expect(page.entries.map((e) => e.by), [Giver.me, Giver.other, Giver.unknown]);
      expect(page.entries.first.reason, 'merci');
      expect(page.entries.last.reason, isNull);
      expect(page.entries.first.givenAt, DateTime.utc(2026, 12, 9, 14, 3));

      final url = requests.single.url;
      expect(url.path, endsWith('/point_events'));
      expect(url.queryParameters['child_id'], 'eq.$childId');
      expect(url.queryParameters['order'], 'given_at.desc.nullslast,id.desc.nullslast');
      expect(url.queryParameters['offset'], '$historyPageSize');
      expect(url.queryParameters['limit'], '${historyPageSize + 1}');
    });

    test('one row more than a page tells that older points remain', () async {
      final (:repository, requests: _) = signedInAnswering(
        (request) => json(request, [for (var n = 0; n <= historyPageSize; n++) row(n)]),
      );
      final page = (await repository.listHistory(childId, 0) as Ok<HistoryPage, DataFailure>).value;
      expect(page.entries, hasLength(historyPageSize));
      expect(page.hasMore, isTrue);
    });

    test('refuses rows it cannot read, and tells a refusal from a missing connection', () async {
      Future<DataFailure> failureWhen(http.Response Function(http.Request) answer) async {
        final (:repository, requests: _) = signedInAnswering(answer);
        final result = await repository.listHistory(childId, 0);
        return (result as Failed<HistoryPage, DataFailure>).failure;
      }

      for (final wrong in [
        {...row(1), 'points': 0},
        {...row(1), 'reason': ''},
        {...row(1), 'given_by': 'someone'},
        {...row(1), 'given_at': 'yesterday'},
        {...row(1), 'id': 'point-1'},
        {...row(1), 'category_id': ''},
      ]) {
        expect(await failureWhen((request) => json(request, [wrong])), DataFailure.unknown);
      }
      expect(
        await failureWhen((request) => json(request, {'message': 'denied'}, 403)),
        DataFailure.unknown,
      );
      expect(await failureWhen((_) => throw http.ClientException('offline')), DataFailure.network);
    });
  });

  group('undoPoint', () {
    test('deletes the point by its id', () async {
      final (:repository, :requests) = signedInAnswering(
        (request) => json(request, [
          {'id': row(1)['id']},
        ]),
      );
      expect(await repository.undoPoint(row(1)['id']! as String), isA<Ok<void, UndoFailure>>());
      expect(requests.single.method, 'DELETE');
      expect(requests.single.url.queryParameters['id'], 'eq.${row(1)['id']}');
    });

    test('nothing deleted means too late: the window is over, or the point is not mine', () async {
      Future<UndoFailure> failureWhen(http.Response Function(http.Request) answer) async {
        final (:repository, requests: _) = signedInAnswering(answer);
        final result = await repository.undoPoint(row(1)['id']! as String);
        return (result as Failed<void, UndoFailure>).failure;
      }

      expect(await failureWhen((request) => json(request, [])), UndoFailure.tooLate);
      expect(
        await failureWhen((request) => json(request, {'message': 'denied'}, 403)),
        UndoFailure.unknown,
      );
      expect(await failureWhen((_) => throw http.ClientException('offline')), UndoFailure.network);
    });
  });

  test('without a session, no point is told as mine', () async {
    final client = SupabaseClient(
      'https://test.supabase.co',
      'anon',
      httpClient: MockClient((request) async => json(request, [row(1)])),
      authOptions: const AuthClientOptions(autoRefreshToken: false),
      postgrestOptions: postgrestOptions,
    );
    final result = await SupabasePointsRepository(client).listHistory(childId, 0);
    expect((result as Ok<HistoryPage, DataFailure>).value.entries.single.by, Giver.other);
  });
}
