import '../../data/children_repository.dart' show DataFailure;
import '../../data/result.dart';
import '../../data/sleeps_repository.dart';
import 'family_list.dart';

/// Whether the family's creatures sleep (ADR 0028), shared by both phones.
class SleepsStore extends FamilyList<Sleep> {
  SleepsStore(this._repository, super.familyId);
  final SleepsRepository _repository;

  @override
  Future<Result<List<Sleep>, DataFailure>> fetch() => _repository.listSleeps();

  @override
  void Function() watch(void Function() onChange) => _repository.watchSleeps(familyId, onChange);

  /// Whether the creature of [childId] sleeps; awake while the sleeps are not read.
  bool asleep(String childId) =>
      items?.any((sleep) => sleep.childId == childId && sleep.asleep) ?? false;

  void _put(String childId, Sleep? sleep) => update(
    (sleeps) => [
      for (final other in sleeps)
        if (other.childId != childId) other,
      ?sleep,
    ],
  );

  /// Puts a child's creature to bed, or wakes it up: at once on screen, back as it was if it could
  /// not be saved. When the child is gone, the sleeps are read again.
  Future<Result<Sleep, SleepFailure>> setAsleep(String childId, bool asleep) async {
    final before = items?.where((sleep) => sleep.childId == childId).firstOrNull;
    // At once: the night falls (or the day comes) under the child's finger.
    _put(childId, Sleep(childId: childId, asleep: asleep));
    final result = await _repository.setAsleep(childId, asleep);
    switch (result) {
      case Ok(value: final saved):
        _put(childId, saved);
      case Failed(failure: SleepFailure.gone):
        await read(silent: true);
      case Failed():
        _put(childId, before);
    }
    return result;
  }
}
