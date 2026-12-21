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

  test('a child added while the list could not be read leads to a new read', () async {
    final repository = FakeChildrenRepository()..nextRead = DataFailure.network;
    final store = ChildrenStore(repository, 'family-1')..start();
    addTearDown(store.dispose);
    // The first read, failed.
    await pumpEventQueue();
    expect(store.state, isA<ChildrenFailed>());
    final child = Child(
      id: 'child-1',
      firstName: 'Léa',
      species: species.first,
      palette: palettes.first,
    );
    repository.children.add(child);
    store.added(child);
    await store.refresh();
    expect((store.state as ChildrenReady).children.single.id, 'child-1');
  });

  test('points given here count at once, and an older read never hides them', () async {
    final child = Child(
      id: 'child-1',
      firstName: 'Léa',
      species: species.first,
      palette: palettes.first,
    );
    final repository = FakeChildrenRepository(children: [child], totals: {child.id: 3});
    final store = ChildrenStore(repository, 'family-1')..start();
    addTearDown(store.dispose);
    await store.refresh();
    final shown = <int>[];
    store.addListener(() => shown.add((store.state as ChildrenReady).totalOf(child)));

    // A read leaves before the points are saved, and answers after.
    final before = repository.reads;
    repository.readHold = Completer<void>();
    final older = store.refresh();
    repository.totals[child.id] = 8;
    store.gave(child.id, 5);
    repository.readHold!.complete();
    await older;

    expect(shown.first, 8);
    expect(shown.every((total) => total == 8), isTrue);
    // The older read, then one sent after the points.
    expect(repository.reads, before + 2);
  });

  test('points given while nothing shows wait for the next read', () async {
    final repository = FakeChildrenRepository()..nextRead = DataFailure.network;
    final store = ChildrenStore(repository, 'family-1')..start();
    addTearDown(store.dispose);
    await pumpEventQueue();
    store.gave('child-1', 5);
    expect(store.state, isA<ChildrenFailed>());
  });

  test('a point undone here is taken off at once, never below zero', () async {
    final child = Child(
      id: 'child-1',
      firstName: 'Léa',
      species: species.first,
      palette: palettes.first,
    );
    final repository = FakeChildrenRepository(children: [child], totals: {child.id: 8});
    final store = ChildrenStore(repository, 'family-1')..start();
    addTearDown(store.dispose);
    await store.refresh();

    repository.readHold = Completer<void>();
    final before = repository.reads;
    final older = store.refresh();
    repository.totals[child.id] = 3;
    store.undid(child.id, 5);
    expect((store.state as ChildrenReady).totalOf(child), 3);
    repository.readHold!.complete();
    await older;
    expect((store.state as ChildrenReady).totalOf(child), 3);
    expect(repository.reads, before + 2);

    store.undid(child.id, 50);
    expect((store.state as ChildrenReady).totalOf(child), 0);
  });

  test('a point undone while nothing shows waits for the next read', () async {
    final repository = FakeChildrenRepository()..nextRead = DataFailure.network;
    final store = ChildrenStore(repository, 'family-1')..start();
    addTearDown(store.dispose);
    await pumpEventQueue();
    store.undid('child-1', 5);
    expect(store.state, isA<ChildrenFailed>());
  });
}
