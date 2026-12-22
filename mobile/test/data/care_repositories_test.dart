import 'dart:convert';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/meals_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/sleeps_repository.dart';
import 'package:eclo/data/supabase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const mealId = '1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const childId = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

Map<String, Object?> mealRow({String? cleanedAt}) => {
  'id': mealId,
  'child_id': childId,
  'eaten_at': '2026-12-18T12:00:00+00:00',
  'cleaned_at': cleanedAt,
};

Map<String, Object?> sleepRow({bool asleep = true}) => {
  'child_id': childId,
  'asleep': asleep,
  'changed_at': '2026-12-18T20:00:00+00:00',
};

http.Response json(http.Request request, int status, Object? body) => http.Response(
  jsonEncode(body),
  status,
  request: request,
  headers: {'content-type': 'application/json'},
);

http.Response raised(http.Request request, String message) =>
    json(request, 400, {'message': message, 'code': 'P0001'});

({SupabaseClient client, List<http.Request> requests}) clientAnswering(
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
  return (client: client, requests: requests);
}

SupabaseMealsRepository meals(http.Response Function(http.Request request) answer) =>
    SupabaseMealsRepository(clientAnswering(answer).client);

SupabaseSleepsRepository sleeps(http.Response Function(http.Request request) answer) =>
    SupabaseSleepsRepository(clientAnswering(answer).client);

void main() {
  group('meals', () {
    test('reads a meal, cleaned once its poop is, and refuses a row it cannot trust', () {
      final meal = mealOf(mealRow())!;
      expect(meal.id, mealId);
      expect(meal.childId, childId);
      expect(meal.eatenAt, DateTime.utc(2026, 12, 18, 12));
      expect(meal.cleaned, isFalse);
      expect(mealOf(mealRow(cleanedAt: '2026-12-18T15:00:00+00:00'))!.cleaned, isTrue);
      expect(mealOf(mealRow(cleanedAt: 'later')), isNull);
      expect(mealOf({...mealRow(), 'eaten_at': 'noon'}), isNull);
      expect(mealOf({...mealRow(), 'id': 'meal'}), isNull);
      expect(mealOf('meal'), isNull);
    });

    test('lists the latest meals first, at most a hundred', () async {
      final (:client, :requests) = clientAnswering((r) => json(r, 200, [mealRow()]));
      final result = await SupabaseMealsRepository(client).listMeals();
      expect((result as Ok<List<Meal>, DataFailure>).value.single.id, mealId);
      final query = requests.single.url.queryParameters;
      expect(query['order'], 'eaten_at.desc.nullslast');
      expect(query['limit'], '$mealsReadLimit');
    });

    test('a list it cannot read fails, and no answer is a network failure', () async {
      expect(
        ((await meals((r) => json(r, 200, [<String, Object?>{}])).listMeals()) as Failed).failure,
        DataFailure.unknown,
      );
      expect(
        ((await meals((_) => throw http.ClientException('x')).listMeals()) as Failed).failure,
        DataFailure.network,
      );
    });

    test('feeds with the game values, and tells why it could not', () async {
      final (:client, :requests) = clientAnswering((r) => json(r, 200, mealRow()));
      final fed = await SupabaseMealsRepository(client).feed(childId);
      expect((fed as Ok<Meal, FeedFailure>).value.id, mealId);
      expect(requests.single.url.path, endsWith('/rpc/feed'));
      expect(jsonDecode(requests.single.body), {
        'child': childId,
        'full_minutes': mealFullMinutes,
        'care_points': carePoints,
      });
      for (final MapEntry(key: message, value: failure) in feedRaised.entries) {
        expect(((await meals((r) => raised(r, message)).feed(childId)) as Failed).failure, failure);
      }
      expect(
        ((await meals((r) => json(r, 200, {})).feed(childId)) as Failed).failure,
        FeedFailure.unknown,
      );
      expect(
        ((await meals((_) => throw http.ClientException('x')).feed(childId)) as Failed).failure,
        FeedFailure.network,
      );
    });

    test('cleans a poop with the care points, and tells why it could not', () async {
      final (:client, :requests) = clientAnswering(
        (r) => json(r, 200, mealRow(cleanedAt: '2026-12-18T15:00:00+00:00')),
      );
      final cleaned = await SupabaseMealsRepository(client).cleanPoop(mealId);
      expect((cleaned as Ok<Meal, CleanFailure>).value.cleaned, isTrue);
      expect(requests.single.url.path, endsWith('/rpc/clean_poop'));
      expect(jsonDecode(requests.single.body), {'meal': mealId, 'care_points': carePoints});
      for (final MapEntry(key: message, value: failure) in cleanRaised.entries) {
        expect(
          ((await meals((r) => raised(r, message)).cleanPoop(mealId)) as Failed).failure,
          failure,
        );
      }
      expect(
        ((await meals((r) => raised(r, 'other')).cleanPoop(mealId)) as Failed).failure,
        CleanFailure.unknown,
      );
      expect(
        ((await meals((r) => json(r, 200, {})).cleanPoop(mealId)) as Failed).failure,
        CleanFailure.unknown,
      );
    });

    test('watching opens a channel for the family, and stops', () {
      final (:client, requests: _) = clientAnswering((r) => json(r, 200, []));
      final stop = SupabaseMealsRepository(client).watchMeals('family-1', () {});
      expect(client.getChannels(), hasLength(1));
      stop();
      expect(client.getChannels(), isEmpty);
    });
  });

  group('sleeps', () {
    test('reads a sleep, and refuses a row it cannot trust', () {
      expect(sleepOf(sleepRow())!.asleep, isTrue);
      expect(sleepOf(sleepRow())!.childId, childId);
      expect(sleepOf({...sleepRow(), 'asleep': 'yes'}), isNull);
      expect(sleepOf({...sleepRow(), 'child_id': 'lea'}), isNull);
    });

    test('lists the sleeps, and fails on a row it cannot read or no answer', () async {
      final listed = await sleeps((r) => json(r, 200, [sleepRow()])).listSleeps();
      expect((listed as Ok<List<Sleep>, DataFailure>).value.single.asleep, isTrue);
      expect(
        ((await sleeps((r) => json(r, 200, [<String, Object?>{}])).listSleeps()) as Failed).failure,
        DataFailure.unknown,
      );
      expect(
        ((await sleeps((_) => throw http.ClientException('x')).listSleeps()) as Failed).failure,
        DataFailure.network,
      );
    });

    test('puts to bed or wakes up, and tells why it could not', () async {
      final (:client, :requests) = clientAnswering((r) => json(r, 200, sleepRow(asleep: false)));
      final woken = await SupabaseSleepsRepository(client).setAsleep(childId, false);
      expect((woken as Ok<Sleep, SleepFailure>).value.asleep, isFalse);
      expect(requests.single.url.path, endsWith('/rpc/set_asleep'));
      expect(jsonDecode(requests.single.body), {'child': childId, 'asleep': false});
      expect(
        ((await sleeps((r) => raised(r, 'child_gone')).setAsleep(childId, true)) as Failed).failure,
        SleepFailure.gone,
      );
      expect(
        ((await sleeps((r) => json(r, 200, {})).setAsleep(childId, true)) as Failed).failure,
        SleepFailure.unknown,
      );
      expect(
        ((await sleeps(
          (_) => throw http.ClientException('x'),
        ).setAsleep(childId, true)) as Failed).failure,
        SleepFailure.network,
      );
    });

    test('watching opens a channel for the family, and stops', () {
      final (:client, requests: _) = clientAnswering((r) => json(r, 200, []));
      final stop = SupabaseSleepsRepository(client).watchSleeps('family-1', () {});
      expect(client.getChannels(), hasLength(1));
      stop();
      expect(client.getChannels(), isEmpty);
    });
  });
}
