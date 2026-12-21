import 'dart:math' as math;
import 'dart:ui';

import 'drawing.dart' show ellipse, rect;
import 'marks.dart';
import 'svg_path.dart';

// The accessories, drawn from the web app's accessoryDrawings.tsx (ADR 0012, 0013): flat shapes
// centred on the origin in a 100 × 100 box, each with its own colours. As the creature of the
// native app (ADR 0036), each main shape gets an outline in its darker tone; the white sticker
// comes with the creature's.

const _outline = 3.5;

Color _c(int rgb) => Color(0xFF000000 | rgb);

/// A shape filled with [fill] and outlined with [line].
List<Mark> _o(Path d, int fill, int line, [double width = _outline]) => [
  Fill(d, _c(fill)),
  Stroke(d, _c(line), width),
];

Mark _f(Path d, int fill, [double opacity = 1]) => Fill(d, _c(fill), opacity);

Path _circle(num cx, num cy, num r) => ellipse(cx, cy, r, r);

/// A rectangle with round corners.
Path _rrect(num x, num y, num w, num h, num r) => Path()
  ..addRRect(
    RRect.fromRectAndRadius(
      Rect.fromLTWH(x.toDouble(), y.toDouble(), w.toDouble(), h.toDouble()),
      Radius.circular(r.toDouble()),
    ),
  );

Path _evenOdd(String data) => svgPath(data)..fillType = PathFillType.evenOdd;

final _flowerPetals = [
  for (final angle in const [0, 72, 144, 216, 288])
    (
      (1600 * math.cos((angle - 90) * math.pi / 180)).round() / 100,
      (1600 * math.sin((angle - 90) * math.pi / 180)).round() / 100,
    ),
];

const _heartLenses = [
  'M-22,15 C-44,2 -41,-15 -30,-15 Q-24,-15 -22,-8 Q-20,-15 -14,-15 C-3,-15 0,2 -22,15Z',
  'M22,15 C0,2 3,-15 14,-15 Q20,-15 22,-8 Q24,-15 30,-15 C41,-15 44,2 22,15Z',
];

/// Each accessory of game.dart, by id.
final Map<String, List<Mark>> accessoryDrawings = {
  'bow': [
    ..._o(svgPath('M0,0 L-30,-20 Q-38,0 -30,20 Z M0,0 L30,-20 Q38,0 30,20 Z'), 0xd4537e, 0x993556),
    _f(_circle(0, 0, 9), 0x993556),
  ],
  'beanie': [
    ..._o(svgPath('M-34,14 Q-34,-34 0,-34 Q34,-34 34,14 Z'), 0xd85a30, 0x993c1d),
    ..._o(_rrect(-38, 8, 76, 16, 8), 0xf0997b, 0x993c1d),
    ..._o(_circle(0, -36, 10), 0xfaece7, 0x993c1d),
  ],
  'glasses': [
    Stroke(svgPath('M-8,0 Q0,-7 8,0'), _c(0x2c2c2a), 4),
    for (final x in const [-22, 22]) ...[
      _f(_circle(x, 0, 15), 0xe6f1fb, 0.45),
      Stroke(_circle(x, 0, 15), _c(0x2c2c2a), 5),
    ],
    _f(_circle(-27, -5, 4), 0xffffff),
    _f(_circle(17, -5, 4), 0xffffff),
  ],
  'scarf': [
    ..._o(_rrect(-40, -22, 80, 18, 9), 0x378add, 0x185fa5),
    ..._o(_rrect(10, -10, 18, 32, 6), 0x185fa5, 0x0c447c),
    _f(rect(10, 12, 18, 5), 0xe6f1fb),
    _f(rect(-24, -22, 6, 18), 0xe6f1fb),
    _f(rect(-4, -22, 6, 18), 0xe6f1fb),
  ],
  'flower': [
    for (final (x, y) in _flowerPetals) ..._o(_circle(x, y, 14), 0xfac775, 0xba7517),
    for (final (x, y) in _flowerPetals) _f(_circle(x, y, 14), 0xfac775),
    ..._o(_circle(0, 0, 11), 0xd85a30, 0x993c1d),
    _f(_circle(-3, -3, 3), 0xfaece7),
  ],
  'crown': [
    ..._o(_circle(-38, -26, 6), 0xfac775, 0xba7517),
    ..._o(_circle(0, -34, 7), 0xfac775, 0xba7517),
    ..._o(_circle(38, -26, 6), 0xfac775, 0xba7517),
    ..._o(svgPath('M-34,14 L-38,-24 L-18,-6 L0,-32 L18,-6 L38,-24 L34,14 Z'), 0xfac775, 0xba7517),
    ..._o(_rrect(-36, 6, 72, 12, 5), 0xef9f27, 0xba7517),
    _f(_circle(0, 12, 5), 0xd4537e),
    _f(_circle(-20, 12, 4), 0x378add),
    _f(_circle(20, 12, 4), 0x378add),
  ],
  'bowtie': [
    ..._o(
      svgPath('M0,-4 L-28,-17 Q-35,0 -28,17 L0,4 Z M0,-4 L28,-17 Q35,0 28,17 L0,4 Z'),
      0xe24b4a,
      0xa32d2d,
    ),
    _f(_circle(-22, 0, 4), 0xfcebeb),
    _f(_circle(22, 0, 4), 0xfcebeb),
    _f(_rrect(-8, -9, 16, 18, 6), 0xa32d2d),
  ],
  'cap': [
    ..._o(svgPath('M-34,14 Q-34,-28 0,-28 Q34,-28 34,14 Z'), 0x378add, 0x185fa5),
    _f(svgPath('M-17,14 Q-17,-28 0,-28 Q17,-28 17,14 Z'), 0xb5d4f4),
    _f(_circle(0, -28, 5), 0x185fa5),
    ..._o(
      svgPath('M-38,14 Q-36,4 0,4 Q36,4 38,14 Q40,25 28,23 Q0,14 -28,23 Q-40,25 -38,14 Z'),
      0x185fa5,
      0x0c447c,
    ),
  ],
  'sunglasses': [
    Stroke(svgPath('M-8,-6 Q0,-11 8,-6'), _c(0xd85a30), 5),
    for (final x in const [-22.0, 22.0])
      Group(
        [Translate(x, 0)],
        [
          _f(
            svgPath(
              'M-15,-12 H15 Q18,-12 18,-8 C18,8 10,15 0,15 C-10,15 -18,8 -18,-8 Q-18,-12 -15,-12 Z',
            ),
            0x2c2c2a,
            0.85,
          ),
          Stroke(
            svgPath(
              'M-15,-12 H15 Q18,-12 18,-8 C18,8 10,15 0,15 C-10,15 -18,8 -18,-8 Q-18,-12 -15,-12 Z',
            ),
            _c(0xd85a30),
            4,
          ),
          _f(svgPath('M-10,-5 L-4,-5 L-9,4 Z'), 0xffffff, 0.7),
        ],
      ),
  ],
  'bandana': [
    ..._o(svgPath('M-36,-12 H36 Q22,10 0,22 Q-22,10 -36,-12 Z'), 0xef9f27, 0xba7517),
    ..._o(_rrect(-39, -22, 78, 15, 7.5), 0xba7517, 0x854f0b),
    for (final (x, y) in const [(-17, 0), (17, 0), (0, 12), (0, -1)])
      _f(_circle(x, y, 3.5), 0xfaeeda),
  ],
  'ladybug': [
    Stroke(svgPath('M-6,-22 Q-8,-32 -15,-32 M6,-22 Q8,-32 15,-32'), _c(0x2c2c2a), 4),
    _f(_circle(0, -16, 13), 0x2c2c2a),
    ..._o(ellipse(0, 5, 25, 23), 0xe24b4a, 0x2c2c2a, 3),
    Stroke(svgPath('M0,-17 V28'), _c(0x2c2c2a), 4),
    for (final x in const [-12, 12]) ...[
      _f(_circle(x, -3, 5), 0x2c2c2a),
      _f(_circle(x, 13, 5), 0x2c2c2a),
    ],
    _f(_circle(-5, -20, 3), 0xffffff),
    _f(_circle(5, -20, 3), 0xffffff),
  ],
  'heart-glasses': [
    Stroke(svgPath('M-8,-4 Q0,-10 8,-4'), _c(0xd4537e), 4),
    for (final lens in _heartLenses) ...[
      _f(svgPath(lens), 0xfbeaf0, 0.4),
      Stroke(svgPath(lens), _c(0xd4537e), 5),
    ],
  ],
  'hero-mask': _o(
    _evenOdd(
      'M0,-15 C10,-24 30,-24 47,-19 C47,4 40,20.5 23,20.5 C11,20.5 6,11 0,8 C-6,11 -11,20.5 '
      '-23,20.5 C-40,20.5 -47,4 -47,-19 C-30,-24 -10,-24 0,-15 Z M-22,-15.5 a13.8,15.5 0 1 0 '
      '0.01,0 Z M22,-15.5 a13.8,15.5 0 1 0 0.01,0 Z',
    ),
    0x534ab7,
    0x3c3489,
    3,
  ),
  'star': [
    ..._o(
      svgPath(
        'M0,-29 L9.4,-11.9 L28.5,-8.3 L15.2,5.9 L17.6,25.3 L0,17 L-17.6,25.3 L-15.2,5.9 '
        'L-28.5,-8.3 L-9.4,-11.9Z',
      ),
      0xfac775,
      0xef9f27,
      7,
    ),
    _f(_circle(-7, -6, 4), 0xfaeeda),
  ],
  'medal': [
    ..._o(svgPath('M-32,-24 H-17 L6,-2 L-6,4 Z'), 0x378add, 0x0c447c, 3),
    ..._o(svgPath('M32,-24 H17 L-6,-2 L6,4 Z'), 0x185fa5, 0x0c447c, 3),
    ..._o(_circle(0, 10, 17), 0xef9f27, 0xba7517, 3),
    _f(_circle(0, 10, 12.5), 0xfac775),
    ..._o(
      svgPath(
        'M0,3.5 L2,7.7 L6.7,8.3 L3.2,11.6 L4.1,16.2 L0,13.9 L-4.1,16.2 L-3.2,11.6 L-6.7,8.3 '
        'L-2,7.7Z',
      ),
      0xfaeeda,
      0xfaeeda,
      2,
    ),
  ],
  'wizard-hat': [
    ..._o(
      svgPath(
        'M-27,14 C-20,-8 -12,-28 4,-42 Q9,-45 11,-40 C12,-32 16,-27 22,-25 Q26,-22 21,-20 '
        'C17,-10 23,2 27,14 Z',
      ),
      0x7f77dd,
      0x534ab7,
    ),
    ..._o(svgPath('M-28,15 Q-25,6 -23,2 Q0,10 23,2 L28,15 Z'), 0xfac775, 0xba7517, 3),
    ..._o(
      svgPath(
        'M-2,-20 L0.4,-15.2 L5.6,-14.5 L1.8,-10.8 L2.7,-5.5 L-2,-8 L-6.7,-5.5 L-5.8,-10.8 '
        'L-9.6,-14.5 L-4.4,-15.2Z',
      ),
      0xfaeeda,
      0xfaeeda,
      2,
    ),
    ..._o(ellipse(0, 16, 42, 8), 0x534ab7, 0x3c3489, 3),
  ],
};
