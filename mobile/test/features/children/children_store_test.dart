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

  group('dress', () {
    final child = Child(
      id: 'child-1',
      firstName: 'Léa',
      species: species.first,
      palette: palettes.first,
    );
    final outfit = [accessories.first.id];

    List<String> worn(ChildrenStore store) =>
        (store.state as ChildrenReady).children.single.accessories;

    Future<(FakeChildrenRepository, ChildrenStore)> open() async {
      final repository = FakeChildrenRepository(children: [child], totals: {child.id: 100});
      final store = ChildrenStore(repository, 'family-1')..start();
      addTearDown(store.dispose);
      await store.refresh();
      return (repository, store);
    }

    test('shows the outfit at once, and keeps it once saved', () async {
      final (repository, store) = await open();
      repository.dressHold = Completer<void>();
      final saving = store.dress(child.id, outfit);
      expect(worn(store), outfit);
      repository.dressHold!.complete();
      expect(await saving, isNull);
      expect(worn(store), outfit);
      expect(repository.outfits.single.$2, outfit);
    });

    test('puts the previous outfit back on a failure, and returns it', () async {
      final (repository, store) = await open();
      repository.nextDress = DataFailure.network;
      expect(await store.dress(child.id, outfit), DataFailure.network);
      expect(worn(store), isEmpty);
    });

    test('saves the outfits one after the other, so the last one shown is kept', () async {
      final (repository, store) = await open();
      repository.dressHold = Completer<void>();
      final newer = [accessories[1].id];
      final first = store.dress(child.id, outfit);
      final second = store.dress(child.id, newer);
      await pumpEventQueue();
      // The second waits for the first to be saved.
      expect(repository.dressing, [outfit]);
      repository.dressHold!.complete();
      await Future.wait([first, second]);
      expect(repository.dressing, [outfit, newer]);
      expect([for (final (_, saved) in repository.outfits) saved], [outfit, newer]);
      expect(worn(store), newer);
    });

    test('a failure does not undo a newer outfit', () async {
      final (repository, store) = await open();
      repository
        ..dressHold = Completer<void>()
        ..nextDress = DataFailure.network;
      final first = store.dress(child.id, outfit);
      final newer = [accessories[1].id];
      final second = store.dress(child.id, newer);
      repository.dressHold!.complete();
      expect(await first, DataFailure.network);
      expect(await second, isNull);
      expect(worn(store), newer);
    });

    test('a read in progress is done again, so it never brings the old outfit back', () async {
      final (repository, store) = await open();
      repository.readHold = Completer<void>();
      final before = repository.reads;
      final read = store.refresh();
      await store.dress(child.id, outfit);
      repository.readHold!.complete();
      await read;
      await pumpEventQueue();
      expect(repository.reads, before + 2);
      expect(worn(store), outfit);
    });

    test('a read waits for the outfits being saved, so it never shows an older one', () async {
      final (repository, store) = await open();
      repository.dressHold = Completer<void>();
      final saving = store.dress(child.id, outfit);
      final before = repository.reads;
      final read = store.refresh();
      await pumpEventQueue();
      expect(repository.reads, before);
      expect(worn(store), outfit);
      repository.dressHold!.complete();
      await Future.wait([saving, read]);
      expect(repository.reads, before + 1);
      expect(worn(store), outfit);
    });

    test('does nothing for a child it does not show', () async {
      final (repository, store) = await open();
      expect(await store.dress('someone-else', outfit), isNull);
      expect(repository.outfits, isEmpty);
    });
  });
}
