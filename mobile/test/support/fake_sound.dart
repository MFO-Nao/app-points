import 'dart:typed_data';

import 'package:eclo/features/sound/sound_player.dart';
import 'package:eclo/features/sound/sounds.dart';

/// Keeps the sounds the app plays, instead of playing them; [broken] makes each one fail.
class FakeSoundOutput implements SoundOutput {
  final played = <Sound>[];
  final wavs = <Uint8List>[];
  var broken = false;

  @override
  Future<void> play(Sound sound, Uint8List wav) async {
    if (broken) throw StateError('No speaker');
    played.add(sound);
    wavs.add(wav);
  }
}
