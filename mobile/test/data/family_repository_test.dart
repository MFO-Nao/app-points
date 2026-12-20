import 'dart:convert';

import 'package:eclo/data/family_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/supabase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const familyId = '6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f';

Map<String, Object> row({int parents = 1, String code = 'ABC234'}) => {
  'id': familyId,
  'code': code,
  'family_members': [
    {'count': parents},
  ],
};

/// PostgREST reads the request back from its response.
http.Response json(http.Request request, int status, Object? body) => http.Response(
  jsonEncode(body),
  status,
  request: request,
  headers: {'content-type': 'application/json'},
);

/// PostgREST, answering [answer]; the requests it got are in [requests].
({SupabaseFamilyRepository repository, List<http.Request> requests}) setUp_(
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
  return (repository: SupabaseFamilyRepository(client), requests: requests);
}

/// The family read back: the rows the parent can see, none or one.
http.Response readBack(http.Request request, Object? family) {
  expect(request.url.path, '/rest/v1/families');
  expect(request.url.queryParameters['select'], 'id,code,family_members(count)');
  return json(request, 200, [?family]);
}

void main() {
  group('familyOf', () {
    test('reads a family and counts its parents', () {
      final family = familyOf(row(parents: 2))!;
      expect((family.id, family.code, family.parentCount), (familyId, 'ABC234', 2));
      expect(familyOf({...row(), 'family_members': <Object>[]})!.parentCount, 0);
    });

    test('refuses a row of another shape', () {
      for (final bad in [
        null,
        'family',
        {...row(), 'id': 'not-a-uuid'},
        {...row(), 'code': 'abc234'},
        {...row(), 'code': 'ABC0O1'},
        {...row(), 'family_members': 'none'},
        {
          ...row(),
          'family_members': [
            {'count': -1},
          ],
        },
        {
          ...row(),
          'family_members': [
            {'count': '1'},
          ],
        },
      ]) {
        expect(familyOf(bad), isNull, reason: '$bad');
      }
    });
  });

  test('failures: the messages the SQL raises, else unknown; no answer is a network failure', () {
    expect(familyFailureOf(const PostgrestException(message: 'family_full')), FamilyFailure.full);
    expect(
      familyFailureOf(const PostgrestException(message: 'already_in_family')),
      FamilyFailure.alreadyInFamily,
    );
    expect(
      familyFailureOf(const PostgrestException(message: 'too_many_attempts')),
      FamilyFailure.tooManyAttempts,
    );
    expect(familyFailureOf(const PostgrestException(message: 'boom')), FamilyFailure.unknown);
    expect(familyFailureOf(http.ClientException('offline')), FamilyFailure.network);
  });

  test('reads the family, or none', () async {
    var family = row(parents: 2) as Object?;
    final (:repository, :requests) = setUp_((request) => readBack(request, family));
    final read = await repository.loadMyFamily() as Ok<Family?, FamilyFailure>;
    expect(read.value!.parentCount, 2);

    family = null;
    expect(await repository.loadMyFamily(), isA<Ok<Family?, FamilyFailure>>());
    expect((await repository.loadMyFamily() as Ok).value, isNull);
    expect(requests, hasLength(3));
  });

  test('a family of another shape is an unknown failure', () async {
    final (:repository, requests: _) = setUp_(
      (request) => json(request, 200, [
        {'id': 1},
      ]),
    );
    expect((await repository.loadMyFamily() as Failed).failure, FamilyFailure.unknown);
  });

  test('creates a family, then reads it back', () async {
    final (:repository, :requests) = setUp_(
      (request) => request.url.path == '/rest/v1/rpc/create_family'
          ? json(request, 200, {'id': familyId, 'code': 'ABC234'})
          : readBack(request, row()),
    );
    final created = await repository.createFamily() as Ok<Family, FamilyFailure>;
    expect(created.value.code, 'ABC234');
    expect(requests.first.method, 'POST');
    expect(requests.map((request) => request.url.path), [
      '/rest/v1/rpc/create_family',
      '/rest/v1/families',
    ]);
  });

  test('joins with the code, normalized, and refuses a wrong one before any request', () async {
    final (:repository, :requests) = setUp_(
      (request) => request.url.path == '/rest/v1/rpc/join_family'
          ? json(request, 200, {'id': familyId, 'code': 'XYZ789'})
          : readBack(request, row(parents: 2, code: 'XYZ789')),
    );
    expect((await repository.joinFamily('AB1') as Failed).failure, FamilyFailure.invalidCode);
    expect(requests, isEmpty);

    final joined = await repository.joinFamily(' xyz-789 ') as Ok<Family, FamilyFailure>;
    expect(joined.value.parentCount, 2);
    expect(jsonDecode(requests.first.body), {'family_code': 'XYZ789'});
  });

  test('an unknown code answers an empty family: not found', () async {
    final (:repository, :requests) = setUp_(
      (request) => json(request, 200, {'id': null, 'code': null, 'created_at': null}),
    );
    expect((await repository.joinFamily('XYZ789') as Failed).failure, FamilyFailure.notFound);
    expect(requests, hasLength(1));
  });

  test('an answer whose id is not a family id is not found either', () async {
    final (:repository, :requests) = setUp_((request) => json(request, 200, {'id': 'family-1'}));
    expect((await repository.createFamily() as Failed).failure, FamilyFailure.notFound);
    expect(requests, hasLength(1));
  });

  test('a full family, or no answer, is told apart', () async {
    final (:repository, requests: _) = setUp_(
      (request) => json(request, 400, {'code': 'P0001', 'message': 'family_full'}),
    );
    expect((await repository.joinFamily('XYZ789') as Failed).failure, FamilyFailure.full);

    final offline = setUp_((request) => throw http.ClientException('offline'));
    expect((await offline.repository.createFamily() as Failed).failure, FamilyFailure.network);
    // A read is not retried: the parent hears « Pas de connexion » at once.
    expect((await offline.repository.loadMyFamily() as Failed).failure, FamilyFailure.network);
    expect(offline.requests, hasLength(2));
  });

  test('joined but not readable back: the read failure, or unknown when there is none', () async {
    var readFails = true;
    final (:repository, requests: _) = setUp_((request) {
      if (request.url.path.startsWith('/rest/v1/rpc/')) return json(request, 200, {'id': familyId});
      if (readFails) throw http.ClientException('offline');
      return readBack(request, null);
    });
    expect((await repository.createFamily() as Failed).failure, FamilyFailure.network);
    readFails = false;
    expect((await repository.createFamily() as Failed).failure, FamilyFailure.unknown);
  });
}
