import 'dart:convert';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/supabase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const childId = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

Map<String, Object?> row({String firstName = 'Léa', Object? accessories = const <String>[]}) => {
  'id': childId,
  'first_name': firstName,
  'color': palettes[1].id,
  'species': species[2].id,
  'accessories': accessories,
};

http.Response json(http.Request request, int status, Object? body) => http.Response(
  jsonEncode(body),
  status,
  request: request,
  headers: {'content-type': 'application/json'},
);

({SupabaseChildrenRepository repository, List<http.Request> requests}) repositoryAnswering(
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
  return (repository: SupabaseChildrenRepository(client), requests: requests);
}

void main() {
  group('childOf', () {
    test('reads a child, with the species and palette of the game', () {
      final child = childOf(row(accessories: [accessories.first.id, 'retired']))!;
      expect((child.id, child.firstName), (childId, 'Léa'));
      expect(child.palette, palettes[1]);
      expect(child.species, species[2]);
      // An accessory the game no longer has is left out.
      expect(child.accessories, [accessories.first.id]);
      expect(childOf({...row(), 'accessories': null})!.accessories, isEmpty);
    });

    test('refuses a row it cannot trust', () {
      expect(childOf({...row(), 'id': 'not-a-uuid'}), isNull);
      expect(childOf(row(firstName: ' ')), isNull);
      expect(childOf({...row(), 'color': 'plaid'}), isNull);
      expect(childOf({...row(), 'species': 'unicorn'}), isNull);
      expect(childOf(row(accessories: 'hat')), isNull);
      expect(childOf(null), isNull);
    });
  });

  test('totalsOf reads the totals by child, and refuses another shape', () {
    expect(
      totalsOf([
        {'child_id': childId, 'total': 42},
      ]),
      {childId: 42},
    );
    expect(
      totalsOf([
        {'child_id': childId, 'total': -1},
      ]),
      isNull,
    );
    expect(totalsOf({'child_id': childId}), isNull);
  });

  group('listChildren', () {
    test('reads the family children, the oldest first', () async {
      final (:repository, :requests) = repositoryAnswering(
        (request) => json(request, 200, [row()]),
      );
      final result = await repository.listChildren();
      expect((result as Ok<List<Child>, DataFailure>).value.single.firstName, 'Léa');
      expect(requests.single.url.path, '/rest/v1/children');
      expect(
        requests.single.url.queryParameters['select'],
        'id,first_name,color,species,accessories',
      );
      expect(requests.single.url.queryParameters['order'], 'created_at.asc.nullslast');
    });

    test('fails when a row cannot be read, or when the server refuses', () async {
      final bad = repositoryAnswering((request) => json(request, 200, [row(firstName: '')]));
      expect(await bad.repository.listChildren(), isA<Failed<List<Child>, DataFailure>>());
      final refused = repositoryAnswering((request) => json(request, 500, {'message': 'boom'}));
      expect(((await refused.repository.listChildren()) as Failed).failure, DataFailure.unknown);
    });

    test('is a network failure when no answer comes', () async {
      final (:repository, requests: _) = repositoryAnswering(
        (_) => throw http.ClientException('offline'),
      );
      expect(((await repository.listChildren()) as Failed).failure, DataFailure.network);
    });
  });

  group('listTotals', () {
    test('reads each child total', () async {
      final (:repository, :requests) = repositoryAnswering(
        (request) => json(request, 200, [
          {'child_id': childId, 'total': 7},
        ]),
      );
      expect(((await repository.listTotals()) as Ok).value, {childId: 7});
      expect(requests.single.url.path, '/rest/v1/child_points');
    });

    test('fails on another shape', () async {
      final (:repository, requests: _) = repositoryAnswering(
        (request) => json(request, 200, [
          {'child_id': childId},
        ]),
      );
      expect(((await repository.listTotals()) as Failed).failure, DataFailure.unknown);
    });
  });

  group('dress', () {
    test('saves the accessories chosen, leaving out those the game does not know', () async {
      final (:repository, :requests) = repositoryAnswering((request) => json(request, 204, null));
      final known = accessories.first.id;
      final result = await repository.dress(childId, [known, 'not-an-accessory']);
      expect(result, isA<Ok<void, DataFailure>>());
      expect(requests.single.method, 'PATCH');
      expect(requests.single.url.queryParameters['id'], 'eq.$childId');
      expect(jsonDecode(requests.single.body), {
        'accessories': [known],
      });
    });

    test('fails when the server refuses', () async {
      final (:repository, requests: _) = repositoryAnswering(
        (request) => json(request, 400, {'message': 'refused'}),
      );
      final result = await repository.dress(childId, const []);
      expect((result as Failed<void, DataFailure>).failure, DataFailure.unknown);
    });
  });

  group('addChild', () {
    test('sends the normalized first name, the colour and the egg, never the family', () async {
      final (:repository, :requests) = repositoryAnswering((request) => json(request, 201, row()));
      final result = await repository.addChild(
        firstName: '  Léa  ',
        species: species[2],
        palette: palettes[1],
      );
      expect((result as Ok<Child, NewChildFailure>).value.id, childId);
      expect(requests.single.method, 'POST');
      expect(jsonDecode(requests.single.body), {
        'first_name': 'Léa',
        'color': palettes[1].id,
        'species': species[2].id,
      });
    });

    test('refuses an empty first name without asking the server', () async {
      final (:repository, :requests) = repositoryAnswering((request) => json(request, 201, row()));
      final result = await repository.addChild(
        firstName: '  ',
        species: species[0],
        palette: palettes[0],
      );
      expect((result as Failed).failure, NewChildFailure.invalidFirstName);
      expect(requests, isEmpty);
    });

    test('explains the limit of children, and other failures', () async {
      Future<NewChildFailure> failureWhen(http.Response Function(http.Request) answer) async {
        final (:repository, requests: _) = repositoryAnswering(answer);
        final result = await repository.addChild(
          firstName: 'Léa',
          species: species[0],
          palette: palettes[0],
        );
        return (result as Failed<Child, NewChildFailure>).failure;
      }

      expect(
        await failureWhen(
          (request) => json(request, 400, {'message': 'too_many_children', 'code': 'P0001'}),
        ),
        NewChildFailure.tooManyChildren,
      );
      expect(
        await failureWhen((request) => json(request, 400, {'message': 'other', 'code': 'P0001'})),
        NewChildFailure.unknown,
      );
      expect(
        await failureWhen((request) => json(request, 201, row(firstName: ''))),
        NewChildFailure.unknown,
      );
      expect(
        await failureWhen((_) => throw http.ClientException('offline')),
        NewChildFailure.network,
      );
    });
  });
}
