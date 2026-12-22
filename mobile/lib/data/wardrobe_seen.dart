import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

// How many accessories each child had unlocked when their wardrobe was last opened on this phone,
// so that « ＋ » shows a dot for the new ones: the web app's wardrobeSeen. Kept on the phone: each
// parent sees what is new to them.

const wardrobeSeenKey = 'eclo.wardrobe-seen.v1';

/// Where the counts are kept: the phone's preferences, or memory in the tests.
abstract interface class SeenStorage {
  Future<String?> read();
  Future<void> write(String value);
}

class PreferencesStorage implements SeenStorage {
  PreferencesStorage([this.key = wardrobeSeenKey]);

  /// Where the value is kept among the phone's preferences.
  final String key;

  // Made on first use: without the phone's storage, reading or writing fails and memory is kept.
  late final _preferences = SharedPreferencesAsync();

  @override
  Future<String?> read() => _preferences.getString(key);

  @override
  Future<void> write(String value) => _preferences.setString(key, value);
}

class WardrobeSeen extends ChangeNotifier {
  WardrobeSeen(this._storage) {
    unawaited(_load());
  }

  final SeenStorage _storage;
  final _seen = <String, int>{};
  var _loaded = false;

  /// Whether the counts were read: until then, no dot is shown, rather than one that goes away.
  bool get loaded => _loaded;

  Future<void> _load() async {
    try {
      final saved = jsonDecode(await _storage.read() ?? '{}');
      if (saved is Map<String, Object?>) {
        for (final MapEntry(:key, :value) in saved.entries) {
          if (value is int && value >= 0) _seen.putIfAbsent(key, () => value);
        }
      }
    } catch (_) {
      // Unreadable: every wardrobe counts as never opened.
    }
    _loaded = true;
    notifyListeners();
  }

  /// The number unlocked when [childId]'s wardrobe was last opened here, or null if never.
  int? seen(String childId) => _seen[childId];

  /// [childId]'s wardrobe is open with [unlocked] accessories.
  void mark(String childId, int unlocked) {
    if (_seen[childId] == unlocked) return;
    _seen[childId] = unlocked;
    notifyListeners();
    // Kept in memory even if the phone cannot save it.
    unawaited(_save());
  }

  Future<void> _save() async {
    try {
      await _storage.write(jsonEncode(_seen));
    } catch (_) {
      // Not saved: this visit still remembers it.
    }
  }
}

/// One for the app; screens listen to it.
final wardrobeSeenProvider = Provider<WardrobeSeen>((ref) {
  final seen = WardrobeSeen(PreferencesStorage());
  ref.onDispose(seen.dispose);
  return seen;
});
