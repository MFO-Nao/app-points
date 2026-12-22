// The rules of a mission, as src/domain/mission.ts: what a child has to do, by when, and for how
// many points. Pure functions: the time comes in as a parameter, and every mission's state is
// derived from its end, set by the database (ADR 0027). Nothing needs to happen when the time is
// over: it is read.

const _hour = 60;
const _day = 24 * _hour;
const _week = 7 * _day;

/// Where a mission stands: still to do, done (points rewarded it), or over without being done.
enum MissionStatus { running, done, expired }

/// What a mission's state is read from: its times, as the database set them, and its points.
abstract interface class Timed {
  String get id;
  DateTime get createdAt;
  DateTime get endsAt;

  /// Whether points rewarded it: undoing them makes it running again, or over.
  bool get done;
}

/// Where [mission] stands at [now]: every phone tells the same at the same time.
MissionStatus missionStatus(Timed mission, DateTime now) {
  if (mission.done) return MissionStatus.done;
  return mission.endsAt.isAfter(now) ? MissionStatus.running : MissionStatus.expired;
}

/// Whether the child still has [mission] to do: not done yet, and still time for it.
bool isRunning(Timed mission, DateTime now) => missionStatus(mission, now) == MissionStatus.running;

/// Whole minutes left, rounded up: « encore 1 min » until the very end. 0 once it is over.
int _minutesLeft(DateTime endsAt, DateTime now) {
  final milliseconds = endsAt.difference(now).inMilliseconds;
  return milliseconds <= 0 ? 0 : (milliseconds / Duration.millisecondsPerMinute).ceil();
}

/// The time left, as a child is told it: « encore 2 j 5 h », « encore 3 h 05 », « encore 8 min ».
String remainingText(DateTime endsAt, DateTime now) {
  final minutes = _minutesLeft(endsAt, now);
  if (minutes >= _day) {
    final days = minutes ~/ _day;
    final hours = (minutes % _day) ~/ _hour;
    return hours > 0 ? 'encore $days j $hours h' : 'encore $days j';
  }
  if (minutes >= _hour) {
    final hours = minutes ~/ _hour;
    final rest = minutes % _hour;
    return rest > 0 ? 'encore $hours h ${'$rest'.padLeft(2, '0')}' : 'encore $hours h';
  }
  return 'encore $minutes min';
}

/// Share of the time still left, from 1 when it starts to 0 when it is over.
double remainingRatio(Timed mission, DateTime now) {
  final length = mission.endsAt.difference(mission.createdAt).inMilliseconds;
  if (length <= 0) return 0;
  return (mission.endsAt.difference(now).inMilliseconds / length).clamp(0, 1).toDouble();
}

/// The missions still running, the one that ends first first: it is the one the creature shows.
/// Missions ending at the same time keep a stable order, by id.
List<M> runningMissions<M extends Timed>(Iterable<M> missions, DateTime now) =>
    [
      for (final mission in missions)
        if (isRunning(mission, now)) mission,
    ]..sort((a, b) {
      final byEnd = a.endsAt.compareTo(b.endsAt);
      return byEnd != 0 ? byEnd : a.id.compareTo(b.id);
    });

/// The missions a child sees: those running, the one ending first first, then those over and not
/// yet closed, the latest over first. Done missions have left.
List<M> visibleMissions<M extends Timed>(Iterable<M> missions, DateTime now) {
  final expired =
      [
        for (final mission in missions)
          if (missionStatus(mission, now) == MissionStatus.expired) mission,
      ]..sort((a, b) {
        final byEnd = b.endsAt.compareTo(a.endsAt);
        return byEnd != 0 ? byEnd : a.id.compareTo(b.id);
      });
  return [...runningMissions(missions, now), ...expired];
}

/// The next time a mission's state changes on its own: the end of the first one running.
DateTime? nextEnd(Iterable<Timed> missions, DateTime now) =>
    runningMissions(missions, now).firstOrNull?.endsAt;

/// Whether a child with [running] missions may get one more ([max]: maxRunningMissions).
bool canLaunchMission(int running, int max) => running < max;

String _plural(int count, String one, String many) => '$count ${count == 1 ? one : many}';

/// A duration offered to the parent: « 30 minutes », « 1 heure », « 3 jours », « 1 semaine ».
String durationLabel(int minutes) {
  if (minutes % _week == 0) return _plural(minutes ~/ _week, 'semaine', 'semaines');
  if (minutes % _day == 0) return _plural(minutes ~/ _day, 'jour', 'jours');
  if (minutes % _hour == 0) return _plural(minutes ~/ _hour, 'heure', 'heures');
  if (minutes < _hour) return _plural(minutes, 'minute', 'minutes');
  return '${minutes ~/ _hour} h ${'${minutes % _hour}'.padLeft(2, '0')}';
}

/// How many missions are running, as the home screen tells it: « 1 mission en cours ».
String runningCountText(int count) => '${_plural(count, 'mission', 'missions')} en cours';
