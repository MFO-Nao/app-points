import 'dart:math' as math;
import 'dart:typed_data';

// The app's sounds, made by the phone from a few notes, as the web app's sounds.ts (ADR 0014): no
// audio file, so nothing to license. Short and soft, in the creature's round style.

enum Wave { sine, triangle, square }

/// One note: a frequency (Hz), possibly gliding to another, from [start] for [duration] (s).
class Note {
  const Note(
    this.frequency, {
    this.glideTo,
    required this.start,
    required this.duration,
    required this.wave,
    required this.volume,
  });

  final double frequency;
  final double? glideTo;
  final double start;
  final double duration;
  final Wave wave;

  /// Loudness, from 0 to 1.
  final double volume;
}

enum Sound { tap, evolution, accessory, success, crunch, bubbles, night, morning }

const sounds = <Sound, List<Note>>{
  // The creature is touched: a little rising « pop ».
  Sound.tap: [Note(520, glideTo: 880, start: 0, duration: 0.14, wave: Wave.sine, volume: 0.25)],
  // A new stage (or hatching): a short rising fanfare, C E G C.
  Sound.evolution: [
    Note(523, start: 0, duration: 0.2, wave: Wave.triangle, volume: 0.25),
    Note(659, start: 0.12, duration: 0.2, wave: Wave.triangle, volume: 0.25),
    Note(784, start: 0.24, duration: 0.2, wave: Wave.triangle, volume: 0.25),
    Note(1047, start: 0.36, duration: 0.5, wave: Wave.triangle, volume: 0.3),
  ],
  // A mission or a routine done: two quick bouncy notes, then a bright one held (G A, then D).
  Sound.success: [
    Note(784, start: 0, duration: 0.12, wave: Wave.square, volume: 0.08),
    Note(880, start: 0.1, duration: 0.12, wave: Wave.square, volume: 0.08),
    Note(1175, start: 0.2, duration: 0.45, wave: Wave.triangle, volume: 0.25),
  ],
  // A new accessory: a bright chime.
  Sound.accessory: [
    Note(1319, start: 0, duration: 0.3, wave: Wave.sine, volume: 0.2),
    Note(1568, start: 0.1, duration: 0.35, wave: Wave.sine, volume: 0.2),
    Note(2093, start: 0.2, duration: 0.5, wave: Wave.sine, volume: 0.15),
  ],
  // The creature eats: three soft crunches, one with each bite, then a happy little note.
  Sound.crunch: [
    Note(220, glideTo: 140, start: 0.54, duration: 0.08, wave: Wave.square, volume: 0.06),
    Note(230, glideTo: 150, start: 0.99, duration: 0.08, wave: Wave.square, volume: 0.06),
    Note(240, glideTo: 160, start: 1.44, duration: 0.08, wave: Wave.square, volume: 0.06),
    Note(880, glideTo: 1175, start: 1.7, duration: 0.25, wave: Wave.sine, volume: 0.2),
  ],
  // A poop cleaned: little bubbles popping, higher and higher.
  Sound.bubbles: [
    Note(660, glideTo: 990, start: 0, duration: 0.09, wave: Wave.sine, volume: 0.18),
    Note(780, glideTo: 1170, start: 0.1, duration: 0.09, wave: Wave.sine, volume: 0.18),
    Note(920, glideTo: 1380, start: 0.2, duration: 0.09, wave: Wave.sine, volume: 0.18),
    Note(1100, glideTo: 1650, start: 0.3, duration: 0.12, wave: Wave.sine, volume: 0.15),
  ],
  // Going to bed: a soft lullaby going down.
  Sound.night: [
    Note(784, start: 0, duration: 0.35, wave: Wave.sine, volume: 0.14),
    Note(659, start: 0.35, duration: 0.35, wave: Wave.sine, volume: 0.13),
    Note(523, start: 0.7, duration: 0.6, wave: Wave.sine, volume: 0.12),
  ],
  // Waking up: a bright little call going up.
  Sound.morning: [
    Note(523, start: 0, duration: 0.14, wave: Wave.triangle, volume: 0.16),
    Note(659, start: 0.14, duration: 0.14, wave: Wave.triangle, volume: 0.16),
    Note(784, start: 0.28, duration: 0.14, wave: Wave.triangle, volume: 0.16),
    Note(1047, start: 0.42, duration: 0.3, wave: Wave.triangle, volume: 0.14),
  ],
};

const sampleRate = 22050;

/// The quietest gain of the envelopes, as Web Audio's exponential ramps start and end there.
const _silence = 0.0001;

/// The soft attack of each note, so that none clicks.
const _attack = 0.02;

double _wave(Wave wave, double phase) {
  final turn = phase - phase.floorToDouble();
  return switch (wave) {
    Wave.sine => math.sin(2 * math.pi * turn),
    Wave.square => turn < 0.5 ? 1 : -1,
    Wave.triangle => 1 - 4 * (turn - 0.5).abs(),
  };
}

/// From [from] to [to] at [t] between 0 and 1, exponentially, as Web Audio's ramps.
double _ramp(double from, double to, double t) => from * math.pow(to / from, t);

/// [notes] as samples from −1 to 1, mixed, at [sampleRate].
Float64List samplesOf(List<Note> notes) {
  final length = notes.map((note) => note.start + note.duration).reduce(math.max);
  final samples = Float64List((length * sampleRate).ceil() + 1);
  for (final note in notes) {
    final first = (note.start * sampleRate).round();
    final count = (note.duration * sampleRate).round();
    var phase = 0.0;
    for (var i = 0; i < count && first + i < samples.length; i++) {
      final t = i / sampleRate;
      final frequency = note.glideTo == null
          ? note.frequency
          : _ramp(note.frequency, note.glideTo!, t / note.duration);
      final gain = t < _attack
          ? _ramp(_silence, note.volume, t / _attack)
          : _ramp(note.volume, _silence, (t - _attack) / (note.duration - _attack));
      samples[first + i] += gain * _wave(note.wave, phase);
      phase += frequency / sampleRate;
    }
  }
  return samples;
}

/// [notes] as a WAV file: 16-bit mono PCM, what every phone plays.
Uint8List wavOf(List<Note> notes) {
  final samples = samplesOf(notes);
  final data = samples.length * 2;
  final bytes = ByteData(44 + data);
  void text(int offset, String value) {
    for (var i = 0; i < value.length; i++) {
      bytes.setUint8(offset + i, value.codeUnitAt(i));
    }
  }

  text(0, 'RIFF');
  bytes.setUint32(4, 36 + data, Endian.little);
  text(8, 'WAVE');
  text(12, 'fmt ');
  bytes.setUint32(16, 16, Endian.little);
  bytes.setUint16(20, 1, Endian.little); // PCM
  bytes.setUint16(22, 1, Endian.little); // mono
  bytes.setUint32(24, sampleRate, Endian.little);
  bytes.setUint32(28, sampleRate * 2, Endian.little);
  bytes.setUint16(32, 2, Endian.little);
  bytes.setUint16(34, 16, Endian.little);
  text(36, 'data');
  bytes.setUint32(40, data, Endian.little);
  for (var i = 0; i < samples.length; i++) {
    bytes.setInt16(44 + i * 2, (samples[i].clamp(-1, 1) * 32767).round(), Endian.little);
  }
  return bytes.buffer.asUint8List();
}
