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

/// Asleep, a slower breath.
const sleepBreathPeriod = Duration(seconds: 4);

/// The « z » of a sleeping creature: how long one rises, and when each of the three starts.
const zPeriod = Duration(milliseconds: 2400);
const zDelays = [0.0, 0.8, 1.6];

/// A « z » rising from its place: how far right and up, and how opaque. With reduced motion it
/// stays, a little faded.
({double dx, double dy, double opacity}) z(double t, {bool reducedMotion = false}) => reducedMotion
    ? (dx: 0, dy: 0, opacity: 0.6)
    : (
        dx: keyframes(t, const [(0, 0), (1, 6)], Curves.easeOut),
        dy: keyframes(t, const [(0, 6), (1, -14)], Curves.easeOut),
        opacity: keyframes(t, const [(0, 0), (0.3, 0.9), (1, 0)], Curves.easeOut),
      );

/// Woken up: it stretches long and low, then stands up.
const wakeDuration = Duration(milliseconds: 1200);
Pose wake(double t) => (
  scaleX: keyframes(t, const [
    (0, 1),
    (0.3, 1.12),
    (0.55, 0.94),
    (0.75, 1),
    (1, 1),
  ], Curves.easeInOut),
  scaleY: keyframes(t, const [
    (0, 1),
    (0.3, 0.86),
    (0.55, 1.08),
    (0.75, 1),
    (1, 1),
  ], Curves.easeInOut),
  lift: keyframes(t, const [(0, 0), (0.55, 0), (0.75, 6), (1, 0)], Curves.easeInOut),
);

/// A meal: the food comes to the mouth and goes in three bites, then « Miam ! » shows.
const mealDuration = Duration(milliseconds: 3200);

/// When the hearts fly, once the three bites are eaten.
const mealHeartsDelay = Duration(milliseconds: 1700);

/// The part of the meal the bites take, from its start.
const _biting = 1800 / 3200;

/// The food at the mouth, at [t] through the meal: its scale and opacity. With reduced motion it
/// shows, then fades.
({double scale, double rise, double opacity}) foodAt(double t, {bool reducedMotion = false}) {
  final u = (t / _biting).clamp(0.0, 1.0);
  if (reducedMotion) {
    return (
      scale: 1,
      rise: 0,
      opacity: keyframes(u, const [(0, 0), (0.1, 1), (0.81, 1), (1, 0)], Curves.easeOut),
    );
  }
  return (
    scale: keyframes(u, const [
      (0, 0.4),
      (0.1, 1.1),
      (0.14, 1),
      (0.28, 1),
      (0.31, 0.72),
      (0.53, 0.72),
      (0.56, 0.45),
      (0.78, 0.45),
      (0.81, 0.2),
      (0.9, 0.2),
      (0.94, 0),
    ], Curves.easeOut),
    rise: keyframes(u, const [(0, 14), (0.1, 0)], Curves.easeOut),
    opacity: keyframes(u, const [(0, 0), (0.1, 1), (0.9, 1), (0.94, 0)], Curves.easeOut),
  );
}

/// The open mouth chewing each bite: how open, from 0 to 1. Still with reduced motion.
double chew(double t, {bool reducedMotion = false}) => reducedMotion
    ? 0
    : keyframes((t / _biting).clamp(0.0, 1.0), const [
        (0, 0),
        (0.14, 0),
        (0.22, 1),
        (0.28, 1),
        (0.36, 0.3),
        (0.47, 1),
        (0.53, 1),
        (0.61, 0.3),
        (0.72, 1),
        (0.78, 1),
        (0.86, 0.3),
        (1, 0),
      ], Curves.easeInOut);

/// The crumbs, falling from the chin with each bite: where, and when, in seconds.
const crumbs = [(x: -5.0, delay: 0.55), (x: 6.0, delay: 1.0), (x: -1.0, delay: 1.45)];

/// A crumb at [seconds] after its start: how far down, and how opaque.
({double fall, double opacity}) crumb(double seconds) {
  final t = seconds / 0.6;
  if (t <= 0 || t >= 1) return (fall: 0, opacity: 0);
  return (
    fall: keyframes(t, const [(0, 0), (0.05, 1), (0.7, 18), (1, 22)], Curves.easeIn),
    opacity: keyframes(t, const [(0, 0), (0.05, 1), (0.7, 1), (1, 0)], Curves.easeIn),
  );
}

/// The « Miam ! » bubble, from half way through the meal: its scale and opacity.
({double scale, double opacity}) miam(double t, {bool reducedMotion = false}) {
  final u = ((t - 0.5) / 0.5).clamp(0.0, 1.0);
  return (
    scale: reducedMotion ? 1 : keyframes(u, const [(0, 0.6), (0.15, 1)], Curves.easeOut),
    opacity: t < 0.5
        ? 0
        : keyframes(u, const [(0, 0), (0.15, 1), (0.8, 1), (1, 0)], Curves.easeOut),
  );
}
