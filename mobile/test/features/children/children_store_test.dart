import 'dart:async';

import 'package:eclo/config/game.dart';
import 'package:eclo/data/children_repository.dart';
import 'package:eclo/features/children/children_store.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/fake_children.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('a change heard during a read leads to one more read, not one per change', () async {
    final repository = FakeChildrenRepository()..readHold = Completer<void>();
    final store = ChildrenStore(repository, 'family-1')..start();
    addTearDown(store.dispose);
    expect(store.state, isA<ChildrenLoading>());

    // Three changes while the first read waits.
    repository.children.add(
      Child(id: 'child-1', firstName: 'Léa', species: species.first, palette: palettes.first),
    );
    repository.otherPhone();
    repository.otherPhone();
    final last = store.refresh();
    repository.readHold!.complete();
    await last;

    expect(repository.reads, 2);
    expect((store.state as ChildrenReady).children.single.firstName, 'Léa');
  });

  test('a child added here is not shown twice when the other read brings it too', () async {
    final first = Child(
      id: 'child-1',
      firstName: 'Léa',
      species: species.first,
      palette: palettes.first,
    );
    final repository = FakeChildrenRepository(children: [first]);
    final store = ChildrenStore(repository, 'family-1')..start();
    addTearDown(store.dispose);
    await store.refresh();
    store.added(first);
    expect((store.state as ChildrenReady).children, hasLength(1));
  });
}
