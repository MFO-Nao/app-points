import 'dart:ui';

import 'drawing.dart';
import 'marks.dart';
import 'svg_path.dart';

// What each species eats (ADR 0028), from the web app's parts/Food.tsx: drawn around the origin,
// about 60 units wide. Their tones are part of their look, like the ink of the outlines, not game
// values.

const _coral = Color(0xFFF0997B);
const _coralDark = Color(0xFF993C1D);
const _berry = Color(0xFFED93B1);
const _berryDark = Color(0xFF993556);
const _leaf = Color(0xFF5DCAA5);
const _leafDark = Color(0xFF0F6E56);

/// The width a food is drawn at.
const foodWidth = 60.0;

/// The crumb falling from the chin while each food is eaten.
const crumbColors = {'fish': _coral, 'berry': _berry, 'pepper': _coral};

List<Mark> _outlined(Path d, Color fill, Color line) => [Fill(d, fill), Stroke(d, line, 2.4)];

final _fish = Group(
  const [Translate(-36, -20)],
  [
    ..._outlined(svgPath('M6,20 C14,6 40,4 52,20 C40,36 14,34 6,20Z'), _coral, _coralDark),
    ..._outlined(svgPath('M50,20 L66,8 C64,16 64,24 66,32Z'), _coral, _coralDark),
    Fill(ellipse(18, 17, 3, 3), ink),
    Fill(ellipse(17, 16, 1, 1), white),
    Stroke(svgPath('M28,12 C32,16 32,24 28,28 M36,13 C40,17 40,23 36,27'), _coralDark, 1.8, 0.6),
  ],
);

final _berryDrawing = Group(
  const [Translate(-25, -27)],
  [
    ..._outlined(ellipse(25, 29, 16, 16), _berry, _berryDark),
    Fill(svgPath('M25,13 C24,7 28,4 33,4 C32,9 29,12 25,13Z'), _leaf),
    Stroke(svgPath('M25,13 C24,7 28,4 33,4 C32,9 29,12 25,13Z'), _leafDark, 2),
    for (final (x, y) in const [(19, 24), (29, 22), (24, 33), (32, 31)])
      Fill(ellipse(x, y, 1.6, 1.6), _berryDark),
    Group(const [Translate(18, 21), Rotate(-35)], [Fill(ellipse(0, 0, 4, 2.4), white, 0.5)]),
  ],
);

final _pepper = Group(
  const [Translate(-30, -24)],
  [
    ..._outlined(
      svgPath('M14,16 C26,10 44,14 50,30 C54,42 46,46 40,40 C34,32 24,28 12,26 C6,24 8,18 14,16Z'),
      _coral,
      _coralDark,
    ),
    Stroke(svgPath('M14,16 C10,10 12,5 18,3'), _leafDark, 3),
    Group(const [Translate(26, 17), Rotate(10)], [Fill(ellipse(0, 0, 6, 2.2), white, 0.5)]),
  ],
);

/// The drawing of each food, by id.
final foodDrawings = <String, Mark>{'fish': _fish, 'berry': _berryDrawing, 'pepper': _pepper};
