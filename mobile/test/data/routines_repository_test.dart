import 'dart:convert';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart' show DataFailure;
import 'package:eclo/data/result.dart';
import 'package:eclo/data/routines_repository.dart';
import 'package:eclo/domain/routine.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;

import 'care_repositories_test.dart' show clientAnswering, json, raised;

const routineId = '2a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const childId = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

Map<String, Object?> routineRow() => {
  'id': routineId,
  'child_id': childId,
  'name': 'Routine du soir',
  'icon': routineIcons.first.id,
  'tasks': ['Se laver les dents', 'Pyjama'],
  'points': 10,
  'days': everyDay,
  'starts_minutes': defaultRoutineStartMinutes,
  'ends_minutes': defaultRoutineEndMinutes,
};

Map<String, Object?> tickRow() => {'routine_id': routineId, 'day': '2026-12-18', 'task_index': 1};

const draft = RoutineDraft(
  name: '  Routine   du soir ',
  icon: 'moon',
  tasks: [' Se laver  les dents', 'Pyjama'],
  points: 10,
  days: everyDay,
  startsMinutes: defaultRoutineStartMinutes,
  endsMinutes: defaultRoutineEndMinutes,
);

const Tick tick = (routineId: routineId, day: '2026-12-18', taskIndex: 1);

SupabaseRoutinesRepository routines(http.Response Function(http.Request request) answer) =>
    SupabaseRoutinesRepository(clientAnswering(answer).client);

Object? failureOf(Result<Object?, Object?> result) => (result as Failed).failure;

void main() {
  test('reads a routine and a tick, and refuses rows it cannot trust', () {
    final routine = routineOf(routineRow())!;
    expect(routine.id, routineId);
    expect(routine.childId, childId);
    expect(routine.tasks, ['Se laver les dents', 'Pyjama']);
    expect(routine.startsMinutes, defaultRoutineStartMinutes);
    for (final wrong in [
      {'icon': 'rocket'},
      {'tasks': <Object?>[]},
      {
        'tasks': [3],
      },
      {'days': 0},
      {'ends_minutes': defaultRoutineStartMinutes},
      {'points': 0},
      {'id': 'routine'},
      {'name': ''},
    ]) {
      expect(routineOf({...routineRow(), ...wrong}), isNull, reason: '$wrong');
    }
    expect(routineOf('routine'), isNull);
    expect(tickOf(tickRow()), tick);
    expect(tickOf({...tickRow(), 'day': 'today'}), isNull);
    expect(tickOf({...tickRow(), 'task_index': -1}), isNull);
  });

  test('lists the routines, the earliest first, and the ticks', () async {
    final (:client, :requests) = clientAnswering(
      (r) => json(r, 200, r.url.path.endsWith('routines') ? [routineRow()] : [tickRow()]),
    );
    final repository = SupabaseRoutinesRepository(client);
    final listed = await repository.listRoutines();
    expect((listed as Ok<List<Routine>, DataFailure>).value.single.id, routineId);
    expect(requests.last.url.queryParameters['order'], 'created_at.asc.nullslast');
    final ticks = await repository.listTicks();
    expect((ticks as Ok<List<Tick>, DataFailure>).value, [tick]);
    expect(
      failureOf(await routines((r) => json(r, 200, [<String, Object?>{}])).listRoutines()),
      DataFailure.unknown,
    );
    expect(
      failureOf(await routines((_) => throw http.ClientException('x')).listTicks()),
      DataFailure.network,
    );
  });

  test('adds and changes a routine normalized, and tells why it could not', () async {
    final (:client, :requests) = clientAnswering(
      (r) => json(
        r,
        r.method == 'POST' ? 201 : 200,
        r.method == 'POST' ? routineRow() : [routineRow()],
      ),
    );
    final repository = SupabaseRoutinesRepository(client);
    final added = await repository.addRoutine(childId, draft);
    expect((added as Ok<Routine, SaveFailure>).value.id, routineId);
    expect(jsonDecode(requests.last.body), {
      'child_id': childId,
      'name': 'Routine du soir',
      'icon': 'moon',
      'tasks': ['Se laver les dents', 'Pyjama'],
      'points': 10,
      'days': everyDay,
      'starts_minutes': defaultRoutineStartMinutes,
      'ends_minutes': defaultRoutineEndMinutes,
    });
    final updated = await repository.updateRoutine(routineId, draft);
    expect((updated as Ok<Routine, SaveFailure>).value.id, routineId);
    expect(requests.last.method, 'PATCH');
    expect(requests.last.url.queryParameters['id'], 'eq.$routineId');
    // Deleted on the other phone: nothing changed.
    expect(
      failureOf(await routines((r) => json(r, 200, [])).updateRoutine(routineId, draft)),
      SaveFailure.gone,
    );
    for (final MapEntry(key: message, value: failure) in saveRaised.entries) {
      expect(
        failureOf(await routines((r) => raised(r, message)).addRoutine(childId, draft)),
        failure,
      );
    }
    expect(
      failureOf(await routines((r) => json(r, 201, {})).addRoutine(childId, draft)),
      SaveFailure.unknown,
    );
    expect(
      failureOf(
        await routines((r) => json(r, 200, [<String, Object?>{}])).updateRoutine(routineId, draft),
      ),
      SaveFailure.unknown,
    );
    expect(
      failureOf(await routines((_) => throw http.ClientException('x')).addRoutine(childId, draft)),
      SaveFailure.network,
    );
  });

  test('never sends a routine the game does not allow', () async {
    final (:client, :requests) = clientAnswering((r) => json(r, 201, routineRow()));
    final repository = SupabaseRoutinesRepository(client);
    for (final wrong in [
      RoutineDraft(
        name: ' ',
        icon: 'moon',
        tasks: draft.tasks,
        points: 10,
        days: 1,
        startsMinutes: 0,
        endsMinutes: 60,
      ),
      RoutineDraft(
        name: 'a',
        icon: 'rocket',
        tasks: draft.tasks,
        points: 10,
        days: 1,
        startsMinutes: 0,
        endsMinutes: 60,
      ),
      RoutineDraft(
        name: 'a',
        icon: 'moon',
        tasks: List.filled(maxRoutineTasks + 1, 'a'),
        points: 10,
        days: 1,
        startsMinutes: 0,
        endsMinutes: 60,
      ),
      RoutineDraft(
        name: 'a',
        icon: 'moon',
        tasks: draft.tasks,
        points: maxPointsPerGift + 1,
        days: 1,
        startsMinutes: 0,
        endsMinutes: 60,
      ),
      RoutineDraft(
        name: 'a',
        icon: 'moon',
        tasks: draft.tasks,
        points: 10,
        days: 0,
        startsMinutes: 0,
        endsMinutes: 60,
      ),
      RoutineDraft(
        name: 'a',
        icon: 'moon',
        tasks: draft.tasks,
        points: 10,
        days: 1,
        startsMinutes: 60,
        endsMinutes: 60,
      ),
    ]) {
      expect(failureOf(await repository.addRoutine(childId, wrong)), SaveFailure.unknown);
      expect(failureOf(await repository.updateRoutine(routineId, wrong)), SaveFailure.unknown);
    }
    expect(requests, isEmpty);
  });

  test('deletes a routine, gone or not', () async {
    final (:client, :requests) = clientAnswering((r) => json(r, 204, null));
    expect(
      await SupabaseRoutinesRepository(client).deleteRoutine(routineId),
      isA<Ok<void, DataFailure>>(),
    );
    expect(requests.single.method, 'DELETE');
    expect(
      failureOf(await routines((_) => throw http.ClientException('x')).deleteRoutine(routineId)),
      DataFailure.network,
    );
  });

  test('ticks a gesture: the last one brings the points once', () async {
    final (:client, :requests) = clientAnswering(
      (r) => json(r, 200, [
        {'id': routineId, 'points': 10},
      ]),
    );
    final finished = await SupabaseRoutinesRepository(client).tick(tick);
    expect((finished as Ok<int?, TickFailure>).value, 10);
    expect(requests.single.url.path, endsWith('/rpc/tick_routine'));
    expect(jsonDecode(requests.single.body), {
      'routine': routineId,
      'day': '2026-12-18',
      'task': 1,
    });
    expect(
      ((await routines((r) => json(r, 200, [])).tick(tick)) as Ok<int?, TickFailure>).value,
      isNull,
    );
    expect(
      failureOf(await routines((r) => json(r, 200, [<String, Object?>{}])).tick(tick)),
      TickFailure.unknown,
    );
    for (final MapEntry(key: message, value: failure) in tickRaised.entries) {
      expect(failureOf(await routines((r) => raised(r, message)).tick(tick)), failure);
    }
    expect(
      failureOf(await routines((_) => throw http.ClientException('x')).tick(tick)),
      TickFailure.network,
    );
  });

  test('unticks a gesture, unless the routine is finished', () async {
    final (:client, :requests) = clientAnswering((r) => json(r, 204, null));
    expect(await SupabaseRoutinesRepository(client).untick(tick), isA<Ok<void, UntickFailure>>());
    final query = requests.single.url.queryParameters;
    expect(query['routine_id'], 'eq.$routineId');
    expect(query['day'], 'eq.2026-12-18');
    expect(query['task_index'], 'eq.1');
    expect(
      failureOf(await routines((r) => raised(r, 'routine_done')).untick(tick)),
      UntickFailure.done,
    );
    expect(
      failureOf(await routines((_) => throw http.ClientException('x')).untick(tick)),
      UntickFailure.network,
    );
  });

  test('follows the routines and the ticks of the family, then stops', () {
    final (:client, requests: _) = clientAnswering((r) => json(r, 200, []));
    final stop = SupabaseRoutinesRepository(client).watchRoutines('family-1', () {});
    expect(client.getChannels(), hasLength(1));
    stop();
    expect(client.getChannels(), isEmpty);
  });
}
