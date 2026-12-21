import 'package:eclo/components/creature/motion.dart';
import 'package:flutter/animation.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('eases between keyframes, and holds the last one', () {
    const frames = [(0.0, 0.0), (0.5, 10.0), (1.0, 0.0)];
    expect(keyframes(0, frames, Curves.linear), 0);
    expect(keyframes(0.25, frames, Curves.linear), 5);
    expect(keyframes(0.5, frames, Curves.linear), 10);
    expect(keyframes(0.75, frames, Curves.linear), 5);
    expect(keyframes(1.5, frames, Curves.linear), 0);
  });

  test('breathes wider and lower half way, from the feet', () {
    expect(breath(0), restPose);
    final half = breath(0.5);
    expect(half.scaleX, closeTo(1.03, 1e-9));
    expect(half.scaleY, closeTo(0.97, 1e-9));
    expect(half.lift, 0);
    expect(breath(1).scaleX, closeTo(1, 1e-9));
  });

  test('blinks for a moment near the end of each period', () {
    expect(blink(0), 1);
    expect(blink(0.9), 1);
    expect(blink(0.95), closeTo(0.1, 1e-9));
    expect(blink(1), 1);
  });

  test('jumps 26 units high, squashed before and after', () {
    expect(jump(0), restPose);
    expect(jump(0.2).scaleY, closeTo(0.9, 1e-9));
    expect(jump(0.5).lift, closeTo(26, 1e-9));
    expect(jump(0.8).scaleX, closeTo(1.06, 1e-9));
    expect(jump(1), restPose);
  });

  test('wobbles 9 degrees each way', () {
    expect(wobble(0.25), closeTo(-9, 1e-9));
    expect(wobble(0.75), closeTo(9, 1e-9));
    expect(wobble(1), 0);
  });

  test('flies a heart up as it fades, or only fades it with reduced motion', () {
    expect(heart(0.05).rise, closeTo(3, 1e-9));
    expect(heart(0.05).opacity, closeTo(1, 1e-9));
    expect(heart(1).rise, 55);
    expect(heart(1).opacity, 0);
    expect(heart(0.5, reducedMotion: true).rise, 0);
    expect(heart(0.5, reducedMotion: true).opacity, heart(0.5).opacity);
  });
}
