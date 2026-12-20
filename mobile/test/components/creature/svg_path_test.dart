import 'dart:ui';

import 'package:eclo/components/creature/svg_path.dart';
import 'package:flutter_test/flutter_test.dart';

Rect bounds(String data) => svgPath(data).getBounds();

void expectRect(Rect actual, Rect expected) {
  for (final (a, b) in [
    (actual.left, expected.left),
    (actual.top, expected.top),
    (actual.right, expected.right),
    (actual.bottom, expected.bottom),
  ]) {
    expect(a, closeTo(b, 0.01));
  }
}

void main() {
  test('reads absolute lines, horizontal and vertical moves', () {
    expectRect(bounds('M0,0 L10,5 H-4 V20Z'), const Rect.fromLTRB(-4, 0, 10, 20));
  });

  test('reads relative commands from the current point', () {
    expectRect(bounds('M10,10 l5,5 h5 v-20 z'), const Rect.fromLTRB(10, -5, 20, 15));
  });

  test('draws lines for the pairs after a move, and starts again after a close', () {
    expectRect(bounds('M0,0 10,0 10,10Z m20,0 5,5'), const Rect.fromLTRB(0, 0, 25, 10));
    expectRect(bounds('m0,0 10,0 0,10'), const Rect.fromLTRB(0, 0, 10, 10));
  });

  test('reads curves, with numbers without separators and in exponent form', () {
    // The bounds of a path hold its control points.
    expectRect(bounds('M0,0 C0,-10 10,-10 10,0'), const Rect.fromLTRB(0, -10, 10, 0));
    expectRect(bounds('M0,0 c0-10 10-10 10,0'), const Rect.fromLTRB(0, -10, 10, 0));
    expectRect(bounds('M0,0 Q5,-10 10,0'), const Rect.fromLTRB(0, -10, 10, 0));
    expectRect(bounds('M0,0 q5,-10 10,0 .25e1,-5 .5e1,0'), const Rect.fromLTRB(0, -10, 15, 0));
  });

  test('reads arcs, as the drawings write ellipses', () {
    expectRect(
      bounds('M-5,0 a5,3 0 1,0 10,0 a5,3 0 1,0 -10,0Z'),
      const Rect.fromLTRB(-5, -3, 5, 3),
    );
    expectRect(bounds('M-5,0 A5,5 0 0,1 5,0'), const Rect.fromLTRB(-5, -5, 5, 0));
  });

  test('refuses what it cannot read', () {
    expect(() => svgPath('10,10'), throwsFormatException);
    expect(() => svgPath('M10'), throwsFormatException);
    expect(() => svgPath('M10,10 L5,Z'), throwsFormatException);
    expect(() => svgPath('M0,0 S5,5 10,0'), throwsFormatException);
  });
}
