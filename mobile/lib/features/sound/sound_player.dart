import 'dart:async';
import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../data/sound_setting.dart';
import 'sounds.dart';

/// Plays the app's sounds, when they are on.
abstract interface class SoundPlayer {
  void play(Sound sound);
}

/// Plays them on the phone (ADR 0014). They follow the silent switch on iPhone and never stop the
/// music of another app: they mix with it.
class PhoneSoundPlayer implements SoundPlayer {
  PhoneSoundPlayer(this._setting);

  final SoundSetting _setting;

  // Each sound made once, on first play.
  final _wavs = <Sound, Uint8List>{};

  // A few players, used in turn: a sound may start before the last one ends.
  final _players = <AudioPlayer>[];
  var _next = 0;
  static const _voices = 3;
  var _ready = false;

  // iPhone: "ambient" follows the silent switch and mixes with another app's music. Android: game
  // sounds that take no audio focus, so that music keeps playing.
  static final _context = AudioContext(
    iOS: AudioContextIOS(category: AVAudioSessionCategory.ambient, options: const {}),
    android: const AudioContextAndroid(
      contentType: AndroidContentType.sonification,
      usageType: AndroidUsageType.game,
      audioFocus: AndroidAudioFocus.none,
    ),
  );

  Future<void> _prepare() async {
    if (_ready) return;
    _ready = true;
    await AudioPlayer.global.setAudioContext(_context);
  }

  @override
  void play(Sound sound) {
    if (!_setting.on) return;
    unawaited(_play(sound));
  }

  Future<void> _play(Sound sound) async {
    try {
      await _prepare();
      final wav = _wavs[sound] ??= wavOf(sounds[sound]!);
      if (_players.length < _voices) _players.add(AudioPlayer());
      final player = _players[_next % _players.length];
      _next++;
      await player.stop();
      await player.play(BytesSource(wav, mimeType: 'audio/wav'));
    } catch (_) {
      // Without sound, the app works the same.
    }
  }

  void dispose() {
    for (final player in _players) {
      unawaited(player.dispose());
    }
  }
}

/// One for the app.
final soundPlayerProvider = Provider<SoundPlayer>((ref) {
  final player = PhoneSoundPlayer(ref.watch(soundSettingProvider));
  ref.onDispose(player.dispose);
  return player;
});
