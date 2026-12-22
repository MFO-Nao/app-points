import 'package:eclo/domain/mission.dart';
import 'package:flutter_test/flutter_test.dart';

final now = DateTime.utc(2026, 12, 16, 10);
DateTime at(int minutes, [int seconds = 0]) =>
    now.add(Duration(minutes: minutes, seconds: seconds));

class M implements Timed {
  M(this.id, this.endsAt, {this.done = false, DateTime? createdAt})
    : createdAt = createdAt ?? endsAt.subtract(const Duration(hours: 1));
  @override
  final String id;
  @override
  final DateTime createdAt;
  @override
  final DateTime endsAt;
  @override
  final bool done;
}

List<String> ids(List<M> missions) => [for (final m in missions) m.id];

void main() {
  test('runs until its end, not a millisecond more, and stops once done', () {
    expect(isRunning(M('a', at(1)), now), isTrue);
    expect(isRunning(M('a', now), now), isFalse);
    expect(isRunning(M('a', at(-1)), now), isFalse);
    expect(isRunning(M('a', at(60), done: true), now), isFalse);
  });

  test('runs until its end, then is over, unless done', () {
    expect(missionStatus(M('a', at(0, 1)), now), MissionStatus.running);
    expect(missionStatus(M('a', now), now), MissionStatus.expired);
    expect(missionStatus(M('a', at(-60)), now), MissionStatus.expired);
    expect(missionStatus(M('a', at(60), done: true), now), MissionStatus.done);
    expect(missionStatus(M('a', at(-60), done: true), now), MissionStatus.done);
  });

  test('shows those running, ending first first, then those over, latest first; never done', () {
    final missions = [
      M('late', at(60)),
      M('old', at(-120)),
      M('done', at(5), done: true),
      M('soon', at(10)),
      M('recent', at(-1)),
      M('recent2', at(-1)),
    ];
    expect(ids(visibleMissions(missions, now)), ['soon', 'late', 'recent', 'recent2', 'old']);
  });

  test('keeps the missions still running, the one ending first first, then by id', () {
    final missions = [
      M('b', at(60)),
      M('over', at(-1)),
      M('done', at(5), done: true),
      M('c', at(10)),
      M('a', at(60)),
    ];
    expect(ids(runningMissions(missions, now)), ['c', 'a', 'b']);
  });

  test('the next end is that of the first mission running, or none', () {
    expect(nextEnd([M('a', at(30)), M('b', at(10)), M('c', at(5), done: true)], now), at(10));
    expect(nextEnd([M('a', at(-1))], now), isNull);
  });

  test('tells the time left simply', () {
    final cases = {
      at(2 * 24 * 60 + 5 * 60): 'encore 2 j 5 h',
      at(3 * 24 * 60): 'encore 3 j',
      // A day minus a second is still a day, rounded up.
      at(24 * 60, -1): 'encore 1 j',
      at(3 * 60 + 12): 'encore 3 h 12',
      at(3 * 60 + 5): 'encore 3 h 05',
      at(2 * 60): 'encore 2 h',
      at(59): 'encore 59 min',
      at(8): 'encore 8 min',
      at(0, 1): 'encore 1 min',
      now: 'encore 0 min',
      at(-5): 'encore 0 min',
    };
    for (final MapEntry(key: endsAt, value: text) in cases.entries) {
      expect(remainingText(endsAt, now), text, reason: '$endsAt');
    }
  });

  test('the share of time left goes from 1 to 0, and stays between them', () {
    final mission = M('a', at(30), createdAt: at(-30));
    expect(remainingRatio(mission, at(-30)), 1);
    expect(remainingRatio(mission, now), 0.5);
    expect(remainingRatio(mission, at(30)), 0);
    expect(remainingRatio(mission, at(-60)), 1);
    expect(remainingRatio(mission, at(60)), 0);
    expect(remainingRatio(M('a', now, createdAt: now), now), 0);
  });

  test('allows missions up to the most a child can have', () {
    expect(canLaunchMission(0, 3), isTrue);
    expect(canLaunchMission(2, 3), isTrue);
    expect(canLaunchMission(3, 3), isFalse);
  });

  test('names the durations offered', () {
    final cases = {
      1: '1 minute',
      30: '30 minutes',
      60: '1 heure',
      180: '3 heures',
      1440: '1 jour',
      4320: '3 jours',
      10080: '1 semaine',
      20160: '2 semaines',
      90: '1 h 30',
      1081: '18 h 01',
    };
    for (final MapEntry(key: minutes, value: label) in cases.entries) {
      expect(durationLabel(minutes), label);
    }
  });

  test('counts the missions running', () {
    expect(runningCountText(1), '1 mission en cours');
    expect(runningCountText(3), '3 missions en cours');
  });
}
