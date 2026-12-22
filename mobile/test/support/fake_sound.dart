import 'package:eclo/data/sound_setting.dart';
import 'package:eclo/features/sound/sound_player.dart';
import 'package:eclo/features/sound/sounds.dart';

/// Keeps the sounds played, when they are on, instead of playing them.
class FakeSoundPlayer implements SoundPlayer {
  FakeSoundPlayer(this.setting);

  final SoundSetting setting;
  final played = <Sound>[];

  @override
  void play(Sound sound) {
    if (setting.on) played.add(sound);
  }
}
