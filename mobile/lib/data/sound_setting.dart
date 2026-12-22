import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'wardrobe_seen.dart';

// Whether the app plays its sounds (ADR 0014): on by default, kept on this phone, as the web app's
// soundSetting. Each parent chooses for their own phone.

const soundSettingKey = 'eclo.sounds.v1';

class SoundSetting extends ChangeNotifier {
  SoundSetting(this._storage) {
    unawaited(_load());
  }

  final SeenStorage _storage;
  var _on = true;

  /// Set on this phone before the saved choice was read: that one is not read over it.
  var _changed = false;

  bool get on => _on;

  Future<void> _load() async {
    try {
      final saved = await _storage.read();
      if (_changed || saved == null) return;
      _on = saved != 'off';
      notifyListeners();
    } catch (_) {
      // Unreadable: the sounds stay on.
    }
  }

  void set({required bool on}) {
    _changed = true;
    if (_on == on) return;
    _on = on;
    notifyListeners();
    unawaited(_save());
  }

  Future<void> _save() async {
    try {
      await _storage.write(_on ? 'on' : 'off');
    } catch (_) {
      // Not saved: the choice holds until the app closes.
    }
  }
}

/// One for the app; the settings and the player listen to it.
final soundSettingProvider = Provider<SoundSetting>((ref) {
  final setting = SoundSetting(PreferencesStorage(soundSettingKey));
  ref.onDispose(setting.dispose);
  return setting;
});
