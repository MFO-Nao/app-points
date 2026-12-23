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

/// Where a sound made by the app is heard: the phone's speaker, or a list in the tests.
abstract interface class SoundOutput {
  Future<void> play(Sound sound, Uint8List wav);
}

/// Plays the sounds when the setting says so, each made once (ADR 0014).
class PhoneSoundPlayer implements SoundPlayer {
  PhoneSoundPlayer(this._setting, this._output);

  final SoundSetting _setting;
  final SoundOutput _output;
  final _wavs = <Sound, Uint8List>{};

  @override
  void play(Sound sound) {
    if (!_setting.on) return;
    unawaited(_play(sound));
  }

  Future<void> _play(Sound sound) async {
    try {
      await _output.play(sound, _wavs[sound] ??= wavOf(sounds[sound]!));
    } catch (_) {
      // Without sound, the app works the same.
    }
  }
}

/// The phone's speaker. The sounds follow the silent switch on iPhone and never stop the music of
/// another app: they mix with it.
class SpeakerOutput implements SoundOutput {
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

  @override
  Future<void> play(Sound sound, Uint8List wav) async {
    if (!_ready) {
      _ready = true;
      await AudioPlayer.global.setAudioContext(_context);
    }
    if (_players.length < _voices) _players.add(AudioPlayer());
    final player = _players[_next % _players.length];
    _next++;
    await player.stop();
    await player.play(BytesSource(wav, mimeType: 'audio/wav'));
  }

  void dispose() {
    for (final player in _players) {
      unawaited(player.dispose());
    }
  }
}

/// Where the sounds go; the tests listen instead.
final soundOutputProvider = Provider<SoundOutput>((ref) {
  final output = SpeakerOutput();
  ref.onDispose(output.dispose);
  return output;
});

/// One for the app.
final soundPlayerProvider = Provider<SoundPlayer>(
  (ref) => PhoneSoundPlayer(ref.watch(soundSettingProvider), ref.watch(soundOutputProvider)),
);
