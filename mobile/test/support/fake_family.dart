import 'dart:async';

import 'package:eclo/data/family_repository.dart';
import 'package:eclo/data/result.dart';
import 'package:eclo/domain/family.dart';

const otherFamily = Family(id: 'family-2', code: 'XYZ789', parentCount: 1);

/// The family of a parent, without network: [family] is theirs, null when they have none; the
/// other parent's family has the code XYZ789.
class FakeFamilyRepository implements FamilyRepository {
  FakeFamilyRepository({this.family});

  Family? family;

  /// The failure the next request returns, once.
  FamilyFailure? next;

  /// The failure the next read of the family returns, once, whatever [next] says.
  FamilyFailure? nextRead;

  /// Held until completed, to see the screen while it waits.
  Completer<void>? hold;

  var loads = 0;

  Future<FamilyResult<T>> _answer<T>(T Function() value) async {
    await hold?.future;
    final failure = next;
    next = null;
    return failure != null ? Failed(failure) : Ok(value());
  }

  @override
  Future<FamilyResult<Family?>> loadMyFamily() {
    loads++;
    final failure = nextRead;
    nextRead = null;
    if (failure != null) return Future.value(Failed(failure));
    return _answer(() => family);
  }

  @override
  Future<FamilyResult<Family>> createFamily() =>
      _answer(() => family = const Family(id: 'family-1', code: 'ABC234', parentCount: 1));

  @override
  Future<FamilyResult<Family>> joinFamily(String code) async {
    if (!isFamilyCode(code)) return const Failed(FamilyFailure.invalidCode);
    if (normalizeFamilyCode(code) != otherFamily.code) next ??= FamilyFailure.notFound;
    return _answer(
      () => family = Family(id: otherFamily.id, code: otherFamily.code, parentCount: 2),
    );
  }
}
