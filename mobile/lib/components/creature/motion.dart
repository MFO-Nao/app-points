import 'dart:ui' show lerpDouble;

import 'package:flutter/animation.dart';

// The creature's movements, the keyframes of the web app's creature.module.css (ADR 0004, 0036):
// each one gives, for a time from 0 to 1 through the movement, the transform to apply.

/// The time [t] eased along keyframes ([at], [value]), with [curve] inside each interval, as CSS
/// applies a timing function between two keyframes.
double keyframes(double t, List<(double, double)> frames, Curve curve) {
  for (var i = 1; i < frames.length; i++) {
    final (from, a) = frames[i - 1];
    final (to, b) = frames[i];
    if (t <= to) return lerpDouble(a, b, curve.transform(((t - from) / (to - from)).clamp(0, 1)))!;
  }
  return frames.last.$2;
}

/// How long each movement lasts.
const breathPeriod = Duration(milliseconds: 2400);
const blinkPeriod = Duration(seconds: 4);
const jumpDuration = Duration(milliseconds: 700);
const wobbleDuration = Duration(milliseconds: 600);
const heartDuration = Duration(seconds: 1);

/// The delay between two hearts of one touch, and how many fly.
const heartStagger = Duration(milliseconds: 120);
const heartsPerTouch = 3;

/// A scale and a lift, from the feet: x and y scale, then how far up, in drawing units.
typedef Pose = ({double scaleX, double scaleY, double lift});

const restPose = (scaleX: 1.0, scaleY: 1.0, lift: 0.0);

/// At rest, a breath: wider and lower half way.
Pose breath(double t) {
  final k = keyframes(t, const [(0, 0), (0.5, 1), (1, 0)], Curves.easeInOut);
  return (scaleX: 1 + 0.03 * k, scaleY: 1 - 0.03 * k, lift: 0);
}

/// The eyes' height: open, then shut for a moment near the end of each period.
double blink(double t) => keyframes(t, const [(0, 1), (0.92, 1), (0.95, 0.1), (1, 1)], Curves.ease);

/// The jump of a touched creature: crouches, leaps, lands squashed.
Pose jump(double t) => (
  scaleX: keyframes(t, const [
    (0, 1),
    (0.2, 1.1),
    (0.5, 0.95),
    (0.8, 1.06),
    (1, 1),
  ], Curves.easeOut),
  scaleY: keyframes(t, const [
    (0, 1),
    (0.2, 0.9),
    (0.5, 1.05),
    (0.8, 0.94),
    (1, 1),
  ], Curves.easeOut),
  lift: keyframes(t, const [(0, 0), (0.2, 0), (0.5, 26), (0.8, 0), (1, 0)], Curves.easeOut),
);

/// The rocking of a touched egg, in degrees.
double wobble(double t) =>
    keyframes(t, const [(0, 0), (0.25, -9), (0.75, 9), (1, 0)], Curves.easeInOut);

/// A heart flying up and fading: how far up, and how opaque. With reduced motion it only fades.
({double rise, double opacity}) heart(double t, {bool reducedMotion = false}) => (
  rise: reducedMotion ? 0 : keyframes(t, const [(0, 0), (0.05, 3), (1, 55)], Curves.easeOut),
  opacity: keyframes(t, const [(0, 0), (0.05, 1), (1, 0)], Curves.easeOut),
);
