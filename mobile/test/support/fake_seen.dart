import 'package:eclo/data/wardrobe_seen.dart';

/// The phone's preferences, in memory.
class MemoryStorage implements SeenStorage {
  MemoryStorage([this.value]);
  String? value;

  /// Makes every read or write fail, as a phone without storage.
  var broken = false;

  @override
  Future<String?> read() async {
    if (broken) throw StateError('No storage');
    return value;
  }

  @override
  Future<void> write(String value) async {
    if (broken) throw StateError('No storage');
    this.value = value;
  }
}
