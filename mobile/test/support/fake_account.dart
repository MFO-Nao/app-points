import 'package:eclo/data/account_repository.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/data/result.dart';

import 'fake_children.dart';
import 'fake_family.dart';

/// Erasing without network: a reset empties the children, a deletion forgets the family.
class FakeAccountRepository implements AccountRepository {
  FakeAccountRepository(this.children, this.family);

  final FakeChildrenRepository children;
  final FakeFamilyRepository family;

  /// The failure the next request returns, once.
  DataFailure? next;

  var resets = 0;
  var deletions = 0;

  Result<void, DataFailure> _answer(void Function() onSuccess) {
    final failure = next;
    next = null;
    if (failure != null) return Failed(failure);
    onSuccess();
    return const Ok(null);
  }

  @override
  Future<Result<void, DataFailure>> resetFamily() async => _answer(() {
    resets++;
    children.children.clear();
    children.totals.clear();
  });

  @override
  Future<Result<void, DataFailure>> deleteAccount() async => _answer(() {
    deletions++;
    family.family = null;
  });
}
