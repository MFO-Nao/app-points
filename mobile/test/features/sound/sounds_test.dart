import 'dart:typed_data';

import 'package:eclo/data/sound_setting.dart';
import 'package:eclo/features/sound/sound_player.dart';
import 'package:eclo/features/sound/sounds.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../support/fake_seen.dart';
import '../../support/fake_sound.dart';

String text(Uint8List bytes, int at) => String.fromCharCodes(bytes.sublist(at, at + 4));

void main() {
  group('sounds', () {
    test('every sound has its notes, short and soft', () {
      expect(sounds.keys, unorderedEquals(Sound.values));
      for (final notes in sounds.values) {
        expect(notes, isNotEmpty);
        for (final note in notes) {
          expect(note.volume, inExclusiveRange(0, 0.5));
          expect(note.start + note.duration, lessThan(2.5));
        }
      }
    });

    test('a sound becomes a WAV file the phone plays: 16-bit mono, as long as its notes', () {
      final notes = sounds[Sound.crunch]!;
      final wav = wavOf(notes);
      final header = ByteData.sublistView(wav);
      expect(text(wav, 0), 'RIFF');
      expect(text(wav, 8), 'WAVE');
      expect(text(wav, 12), 'fmt ');
      expect(text(wav, 36), 'data');
      expect(header.getUint16(20, Endian.little), 1);
      expect(header.getUint16(22, Endian.little), 1);
      expect(header.getUint32(24, Endian.little), sampleRate);
      expect(header.getUint16(34, Endian.little), 16);
      final data = header.getUint32(40, Endian.little);
      expect(wav.length, 44 + data);
      expect(header.getUint32(4, Endian.little), 36 + data);
      // 1.95 s: the last note ends at 1.7 + 0.25.
      expect(data / 2 / sampleRate, closeTo(1.95, 0.01));
    });

    test('notes start in silence, softly, and never clip', () {
      for (final notes in sounds.values) {
        final samples = samplesOf(notes);
        expect(samples.every((sample) => sample.abs() <= 1), isTrue);
        expect(samples.first.abs(), lessThan(0.001));
        expect(samples.reduce((a, b) => a.abs() > b.abs() ? a : b).abs(), greaterThan(0.05));
      }
      // The crunch waits for the first bite: silent until 0.54 s.
      final crunch = samplesOf(sounds[Sound.crunch]!);
      expect(crunch.take((0.5 * sampleRate).round()).every((sample) => sample == 0), isTrue);
    });

    test('a glide moves the pitch: the tap rises', () {
      final tap = samplesOf(sounds[Sound.tap]!);
      int crossings(Iterable<double> part) {
        var count = 0;
        double? last;
        for (final sample in part) {
          if (last != null && (last < 0) != (sample < 0)) count++;
          last = sample;
        }
        return count;
      }

      final half = tap.length ~/ 2;
      expect(crossings(tap.skip(half)), greaterThan(crossings(tap.take(half))));
    });
  });

  group('the setting', () {
    test('on by default, then as saved on this phone', () async {
      final fresh = SoundSetting(MemoryStorage());
      expect(fresh.on, isTrue);
      await pumpEventQueue();
      expect(fresh.on, isTrue);

      final off = SoundSetting(MemoryStorage('off'));
      var heard = 0;
      off.addListener(() => heard++);
      await pumpEventQueue();
      expect(off.on, isFalse);
      expect(heard, 1);
    });

    test('a change is kept on the phone, and wins over a read still on its way', () async {
      final storage = MemoryStorage('off');
      final setting = SoundSetting(storage)..set(on: true);
      await pumpEventQueue();
      expect(setting.on, isTrue);
      setting.set(on: false);
      await pumpEventQueue();
      expect(storage.value, 'off');
      setting.set(on: true);
      await pumpEventQueue();
      expect(storage.value, 'on');
      // The same choice again: nothing to save.
      storage.value = null;
      setting.set(on: true);
      await pumpEventQueue();
      expect(storage.value, isNull);
    });

    test('without storage, the sounds stay on and a change holds while the app is open', () async {
      final storage = MemoryStorage()..broken = true;
      final setting = SoundSetting(storage);
      await pumpEventQueue();
      expect(setting.on, isTrue);
      setting.set(on: false);
      await pumpEventQueue();
      expect(setting.on, isFalse);
    });
  });

  group('the player', () {
    test('plays a sound only while the sounds are on, each made once', () async {
      final setting = SoundSetting(MemoryStorage());
      await pumpEventQueue();
      final output = FakeSoundOutput();
      final player = PhoneSoundPlayer(setting, output)
        ..play(Sound.tap)
        ..play(Sound.tap);
      await pumpEventQueue();
      expect(output.played, [Sound.tap, Sound.tap]);
      expect(identical(output.wavs[0], output.wavs[1]), isTrue);
      expect(output.wavs[0], wavOf(sounds[Sound.tap]!));

      setting.set(on: false);
      player.play(Sound.success);
      await pumpEventQueue();
      expect(output.played, hasLength(2));
    });

    test('a speaker failing leaves the app as it was', () async {
      final setting = SoundSetting(MemoryStorage());
      final output = FakeSoundOutput()..broken = true;
      PhoneSoundPlayer(setting, output).play(Sound.night);
      await pumpEventQueue();
      expect(output.played, isEmpty);
    });
  });
}
