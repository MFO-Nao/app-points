import 'package:eclo/data/wardrobe_seen.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fake_seen.dart';

void main() {
  Future<WardrobeSeen> loaded(MemoryStorage storage) async {
    final seen = WardrobeSeen(storage);
    addTearDown(seen.dispose);
    await pumpEventQueue();
    return seen;
  }

  test('reads what each wardrobe showed, and keeps only counts', () async {
    final seen = await loaded(MemoryStorage('{"a":2,"b":-1,"c":"x"}'));
    expect(seen.loaded, isTrue);
    expect(seen.seen('a'), 2);
    expect(seen.seen('b'), isNull);
    expect(seen.seen('c'), isNull);
  });

  test('an unreadable or missing record counts as never opened', () async {
    for (final storage in [MemoryStorage('not json'), MemoryStorage('[1]'), MemoryStorage()]) {
      final seen = await loaded(storage);
      expect(seen.loaded, isTrue);
      expect(seen.seen('a'), isNull);
    }
  });

  test('marks a wardrobe seen, tells it, and saves it once', () async {
    final storage = MemoryStorage();
    final seen = await loaded(storage);
    var told = 0;
    seen.addListener(() => told++);
    seen
      ..mark('a', 3)
      ..mark('a', 3);
    await pumpEventQueue();
    expect(seen.seen('a'), 3);
    expect(told, 1);
    expect(storage.value, '{"a":3}');
  });

  test('without storage, the phone still remembers it for this visit', () async {
    final storage = MemoryStorage()..broken = true;
    final seen = await loaded(storage);
    expect(seen.loaded, isTrue);
    seen.mark('a', 1);
    await pumpEventQueue();
    expect(seen.seen('a'), 1);
  });
}
