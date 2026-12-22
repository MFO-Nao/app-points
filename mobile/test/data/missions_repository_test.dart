import 'dart:convert';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/missions_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/data/supabase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const missionId = '1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const childId = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

Map<String, Object?> row({Object? rewards, String title = 'Ranger ta chambre'}) => {
  'id': missionId,
  'child_id': childId,
  'title': title,
  'points': 20,
  'duration_minutes': 60,
  'created_at': '2026-12-16T10:00:00+00:00',
  'ends_at': '2026-12-16T11:00:00+00:00',
  'point_events': rewards,
};

http.Response json(http.Request request, int status, Object? body) => http.Response(
  jsonEncode(body),
  status,
  request: request,
  headers: {'content-type': 'application/json'},
);

http.Response raised(http.Request request, String message) =>
    json(request, 400, {'message': message, 'code': 'P0001'});

({SupabaseMissionsRepository repository, List<http.Request> requests}) repositoryAnswering(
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
  return (repository: SupabaseMissionsRepository(client), requests: requests);
}

const newMission = NewMission(title: '  Ranger   ta chambre ', points: 20, durationMinutes: 60);

void main() {
  group('missionOf', () {
    test('reads a mission, done while points refer to it', () {
      final mission = missionOf(row())!;
      expect(mission.id, missionId);
      expect(mission.childId, childId);
      expect(mission.title, 'Ranger ta chambre');
      expect(mission.points, 20);
      expect(mission.durationMinutes, 60);
      expect(mission.createdAt, DateTime.utc(2026, 12, 16, 10));
      expect(mission.endsAt, DateTime.utc(2026, 12, 16, 11));
      expect(mission.done, isFalse);
      expect(missionOf(row(rewards: {'id': 'x'}))!.done, isTrue);
      expect(missionOf(row(rewards: []))!.done, isFalse);
      expect(
        missionOf(
          row(
            rewards: [
              {'id': 'x'},
            ],
          ),
        )!.done,
        isTrue,
      );
      expect(mission.completed().done, isTrue);
    });

    test('refuses a row it cannot trust', () {
      expect(missionOf(row(title: '')), isNull);
      expect(missionOf(row(rewards: 'yes')), isNull);
      expect(missionOf({...row(), 'id': 'not-a-uuid'}), isNull);
      expect(missionOf({...row(), 'ends_at': 'tomorrow'}), isNull);
      expect(missionOf({...row(), 'points': 0}), isNull);
      expect(missionOf('row'), isNull);
    });
  });

  test('lists the missions, the latest ending first, at most a hundred', () async {
    final (:repository, :requests) = repositoryAnswering((r) => json(r, 200, [row()]));
    final result = await repository.listMissions();
    expect((result as Ok<List<Mission>, DataFailure>).value.single.id, missionId);
    final query = requests.single.url.queryParameters;
    expect(query['order'], 'ends_at.desc.nullslast');
    expect(query['limit'], '$missionsReadLimit');
    expect(query['select'], contains('point_events(id)'));
  });

  test('a list it cannot read, or a refusal, fails', () async {
    var (:repository, requests: _) = repositoryAnswering((r) => json(r, 200, [row(title: '')]));
    expect(((await repository.listMissions()) as Failed).failure, DataFailure.unknown);
    (:repository, requests: _) = repositoryAnswering((r) => json(r, 500, {'message': 'no'}));
    expect(((await repository.listMissions()) as Failed).failure, DataFailure.unknown);
  });

  test('no answer is a network failure', () async {
    final (:repository, requests: _) = repositoryAnswering((_) => throw http.ClientException('x'));
    expect(((await repository.listMissions()) as Failed).failure, DataFailure.network);
    expect(((await repository.withdrawMission(missionId)) as Failed).failure, DataFailure.network);
  });

  group('launchMission', () {
    test('sends the normalized title, the points and the duration, never the times', () async {
      final (:repository, :requests) = repositoryAnswering((r) => json(r, 201, row()));
      final result = await repository.launchMission(childId, newMission);
      expect((result as Ok<Mission, LaunchFailure>).value.id, missionId);
      expect(requests.single.method, 'POST');
      expect(jsonDecode(requests.single.body), {
        'child_id': childId,
        'title': 'Ranger ta chambre',
        'points': 20,
        'duration_minutes': 60,
      });
    });

    test('refuses what the game does not allow without asking the server', () async {
      final (:repository, :requests) = repositoryAnswering((r) => json(r, 201, row()));
      for (final mission in [
        const NewMission(title: ' ', points: 20, durationMinutes: 60),
        const NewMission(title: 'Lire', points: 0, durationMinutes: 60),
        const NewMission(title: 'Lire', points: maxPointsPerGift + 1, durationMinutes: 60),
        const NewMission(title: 'Lire', points: 20, durationMinutes: 7),
      ]) {
        expect(
          ((await repository.launchMission(childId, mission)) as Failed).failure,
          LaunchFailure.unknown,
        );
      }
      expect(requests, isEmpty);
    });

    test('explains too many missions, and other failures', () async {
      var (:repository, requests: _) = repositoryAnswering((r) => raised(r, 'too_many_missions'));
      expect(
        ((await repository.launchMission(childId, newMission)) as Failed).failure,
        LaunchFailure.tooMany,
      );
      (:repository, requests: _) = repositoryAnswering((r) => json(r, 201, row(title: '')));
      expect(
        ((await repository.launchMission(childId, newMission)) as Failed).failure,
        LaunchFailure.unknown,
      );
      (:repository, requests: _) = repositoryAnswering((_) => throw http.ClientException('x'));
      expect(
        ((await repository.launchMission(childId, newMission)) as Failed).failure,
        LaunchFailure.network,
      );
    });
  });

  group('completeMission', () {
    test('only names the mission, and returns its points', () async {
      final (:repository, :requests) = repositoryAnswering(
        (r) => json(r, 200, {'id': 'point-1', 'points': 20}),
      );
      final result = await repository.completeMission(missionId);
      expect((result as Ok<int, CompleteFailure>).value, 20);
      expect(requests.single.url.path, endsWith('/rpc/complete_mission'));
      expect(jsonDecode(requests.single.body), {'mission': missionId});
    });

    test('explains a mission done, over or gone, and other failures', () async {
      final cases = {
        'mission_done': CompleteFailure.done,
        'mission_expired': CompleteFailure.expired,
        'mission_gone': CompleteFailure.gone,
        'other': CompleteFailure.unknown,
      };
      for (final MapEntry(key: message, value: failure) in cases.entries) {
        final (:repository, requests: _) = repositoryAnswering((r) => raised(r, message));
        expect(((await repository.completeMission(missionId)) as Failed).failure, failure);
      }
      final (:repository, requests: _) = repositoryAnswering((r) => json(r, 200, {'id': 'x'}));
      expect(
        ((await repository.completeMission(missionId)) as Failed).failure,
        CompleteFailure.unknown,
      );
    });
  });

  group('relaunchMission', () {
    test('only names the mission, and returns it started again', () async {
      final (:repository, :requests) = repositoryAnswering((r) => json(r, 200, row()));
      final result = await repository.relaunchMission(missionId);
      expect((result as Ok<Mission, RelaunchFailure>).value.id, missionId);
      expect(requests.single.url.path, endsWith('/rpc/relaunch_mission'));
      expect(jsonDecode(requests.single.body), {'mission': missionId});
    });

    test('explains why the database refuses', () async {
      final cases = {
        'mission_done': RelaunchFailure.done,
        'mission_gone': RelaunchFailure.gone,
        'mission_running': RelaunchFailure.running,
        'too_many_missions': RelaunchFailure.tooMany,
        'other': RelaunchFailure.unknown,
      };
      for (final MapEntry(key: message, value: failure) in cases.entries) {
        final (:repository, requests: _) = repositoryAnswering((r) => raised(r, message));
        expect(((await repository.relaunchMission(missionId)) as Failed).failure, failure);
      }
    });
  });

  test('withdraws a mission by its id, even one already gone', () async {
    final (:repository, :requests) = repositoryAnswering((r) => json(r, 204, null));
    expect(await repository.withdrawMission(missionId), isA<Ok<void, DataFailure>>());
    expect(requests.single.method, 'DELETE');
    expect(requests.single.url.queryParameters['id'], 'eq.$missionId');
  });
}
