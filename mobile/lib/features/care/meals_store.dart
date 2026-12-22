import '../../data/children_repository.dart' show DataFailure;
import '../../data/meals_repository.dart';
import '../../data/result.dart';
import 'family_list.dart';

/// The family's meals (ADR 0028). Whether a creature is full, and its poops, are not kept here:
/// they are read from the meals' times.
class MealsStore extends FamilyList<Meal> {
  MealsStore(this._repository, super.familyId);
  final MealsRepository _repository;

  @override
  Future<Result<List<Meal>, DataFailure>> fetch() => _repository.listMeals();

  @override
  void Function() watch(void Function() onChange) => _repository.watchMeals(familyId, onChange);

  /// The meals of [childId], when they are read.
  List<Meal> of(String childId) => [
    for (final meal in items ?? const <Meal>[])
      if (meal.childId == childId) meal,
  ];

  /// Feeds a child's creature; once saved, the meal is among the meals. When the database finds it
  /// still full (the other phone fed it first), the meals are read again.
  Future<Result<Meal, FeedFailure>> feed(String childId) async {
    final result = await _repository.feed(childId);
    switch (result) {
      case Ok(value: final saved):
        // Realtime may have brought it already.
        update((meals) => [saved, ...meals.where((m) => m.id != saved.id)]);
      case Failed(failure: FeedFailure.full):
        await read(silent: true);
      case Failed():
        break;
    }
    return result;
  }

  /// Cleans the poop of a meal; once saved, the meal is cleaned. When the database finds it cleaned
  /// already, or gone, the meals are read again.
  Future<Result<Meal, CleanFailure>> clean(String mealId) async {
    final result = await _repository.cleanPoop(mealId);
    switch (result) {
      case Ok(value: final cleaned):
        update((meals) => [for (final m in meals) m.id == mealId ? cleaned : m]);
      case Failed(failure: CleanFailure.cleaned || CleanFailure.gone):
        // This phone was behind: the other one cleaned it, or the child is gone.
        await read(silent: true);
      case Failed():
        break;
    }
    return result;
  }
}
