import 'dart:ui';

import '../../config/game.dart';
import 'marks.dart';
import 'svg_path.dart';

// The parts every species shares, translated from docs/reference/creature-atelier.html, option B
// (ADR 0036): flat shapes with a double shadow and a light rim, sparkling eyes with a coloured
// iris, freckled cheeks. Shape values belong to the drawing; colours come from game.dart.

const ink = Color(0xFF2C2C2A);
const cheek = Color(0xFFE5636B);
const white = Color(0xFFFFFFFF);

const sides = [-1, 1];

/// A palette's colours, read from game.dart.
class CreatureColors {
  CreatureColors(Palette palette)
    : body = _hex(palette.body),
      dark = _hex(palette.dark),
      light = _hex(palette.light);

  final Color body;
  final Color dark;
  final Color light;

  static Color _hex(String hex) => Color(0xFF000000 | int.parse(hex.substring(1), radix: 16));
}

/// [v] rounded to a tenth, as the web drawings write their numbers.
String n(num v) {
  final rounded = (v * 10).round() / 10;
  return rounded == rounded.truncateToDouble() ? rounded.toInt().toString() : '$rounded';
}

/// An ellipse centred on ([cx], [cy]).
Path ellipse(num cx, num cy, num rx, num ry) => Path()
  ..addOval(
    Rect.fromCenter(
      center: Offset(cx.toDouble(), cy.toDouble()),
      width: rx.abs() * 2.0,
      height: ry.abs() * 2.0,
    ),
  );

/// The part of [path] left uncovered when it moves by ([dx], [dy]): a crescent on the other side.
Path crescent(Path path, double dx, double dy) =>
    Path.combine(PathOperation.difference, path, path.shift(Offset(dx, dy)));

/// A flat shape: base tone, a double crescent shadow bottom-right, a light rim top-left, the
/// [inner] decoration, and an outline ([line], an open outline, replaces it; [outlined] false
/// leaves it out).
Mark shape(
  Path d,
  Color fill,
  CreatureColors p, {
  bool shade = true,
  List<Mark> inner = const [],
  Path? line,
  bool outlined = true,
  List<Move> moves = const [],
  double dx = -6,
  double dy = -5,
  double sw = 2.6,
}) {
  final marks = <Mark>[
    Fill(d, fill),
    Clipped(d, [
      ...inner,
      if (shade) ...[
        Fill(crescent(d, dx, dy), p.dark, 0.2),
        Fill(crescent(d, dx * 0.45, dy * 0.45), p.dark, 0.24),
        Fill(crescent(d, 3, 3), white, 0.38),
      ],
    ]),
    if (outlined) Stroke(line ?? d, p.dark, sw * 1.3),
  ];
  return moves.isEmpty ? Group(const [], marks) : Group(moves, marks);
}

Mark fillOnly(Path d, Color color, [double opacity = 1]) => Fill(d, color, opacity);

Mark lineOf(Path d, Color color, [double width = 2, double opacity = 1]) =>
    Stroke(d, color, width, opacity);

/// A soft white reflection, tilted by [rotation] degrees.
Mark shine(num cx, num cy, num rx, num ry, [double rotation = -30]) => Group(
  [Translate(cx.toDouble(), cy.toDouble()), Rotate(rotation)],
  [Fill(ellipse(0, 0, rx, ry), white, 0.4)],
);

/// Friendly sparkling eyes with a coloured iris, three sparkles and a lid. [age] 0..3 adds a lash
/// that stretches outwards.
List<Mark> eyes(CreatureColors p, num cx, num cy, num gap, num rx, num ry, int age) => [
  for (final s in sides)
    ...() {
      final x = cx + gap * s;
      final eye = ellipse(x, cy, rx, ry);
      return <Mark>[
        Blink(Offset(x.toDouble(), cy.toDouble()), [
          Fill(eye, ink),
          Clipped(eye, [
            Fill(ellipse(x, cy + ry * 0.3, rx * 0.85, ry * 0.62), p.dark),
            Fill(ellipse(x, cy + ry * 0.5, rx * 0.62, ry * 0.38), p.body),
            Fill(ellipse(x, cy + ry * 0.05, rx * 0.42, ry * 0.45), ink),
          ]),
          Fill(ellipse(x - rx * 0.28, cy - ry * 0.38, rx * 0.44, rx * 0.44), white),
          Fill(ellipse(x + rx * 0.42, cy + ry * 0.38, rx * 0.2, rx * 0.2), white),
          Fill(ellipse(x + rx * 0.3, cy - ry * 0.62, rx * 0.1, rx * 0.1), white),
        ]),
        lineOf(
          svgPath(
            'M${n(x - rx * 1.02)},${n(cy - ry * 0.35)} Q${n(x)},${n(cy - ry * 1.28)} '
            '${n(x + rx * 1.02)},${n(cy - ry * 0.35)}',
          ),
          ink,
          2.6,
        ),
        if (age >= 2)
          lineOf(
            svgPath(
              'M${n(x + s * rx * 0.55)},${n(cy - ry * 0.82)} Q${n(x + s * rx * 0.95)},'
              '${n(cy - ry * 0.6)} ${n(x + s * (rx + (age == 3 ? 3.5 : 2)))},${n(cy - ry * 0.72)}',
            ),
            ink,
            2.4,
          ),
      ];
    }(),
];

/// Blushing cheeks, each with three freckles of light.
List<Mark> cheeks(num cx, num y, num gap, num r) => [
  for (final s in sides) ...[
    Fill(ellipse(cx + gap * s, y, r, r * 0.6), cheek, 0.6),
    for (final k in const [-0.4, 0.0, 0.4])
      Fill(ellipse(cx + gap * s + r * k, y - r * 0.05 + k.abs() * r * 0.2, 0.9, 0.9), white, 0.9),
  ],
];

/// A small nose over a cat-like mouth.
List<Mark> muzzle(num cx, num y, num w) => [
  Fill(
    svgPath(
      'M${cx - 3.2},${y - 5} Q$cx,${y - 7} ${cx + 3.2},${y - 5} Q${cx + 1.5},${y - 1.5} '
      '$cx,${y - 1.5} Q${cx - 1.5},${y - 1.5} ${cx - 3.2},${y - 5}Z',
    ),
    ink,
  ),
  lineOf(
    svgPath(
      'M${cx - w},$y Q${cx - w / 2},${y + w * 0.75} $cx,$y Q${cx + w / 2},${y + w * 0.75} '
      '${cx + w},$y',
    ),
    ink,
  ),
];

/// An open smile.
List<Mark> smile(num cx, num y, num w) {
  final d = svgPath(
    'M${cx - w},$y Q$cx,${y + 2.5} ${cx + w},$y Q$cx,${y + w * 1.7} ${cx - w},${y}Z',
  );
  return [Fill(d, ink), Stroke(d, ink, 1.6)];
}

/// Soft heart-like face: round skull, full cheeks, small chin.
Path face(num cx, num cy, num w, num h) => svgPath(
  'M$cx,${n(cy - h)} C${n(cx + w * 0.62)},${n(cy - h)} ${cx + w},${n(cy - h * 0.5)} ${cx + w},'
  '${n(cy + h * 0.12)} C${cx + w},${n(cy + h * 0.68)} ${n(cx + w * 0.45)},${cy + h} $cx,${cy + h} '
  'C${n(cx - w * 0.45)},${cy + h} ${cx - w},${n(cy + h * 0.68)} ${cx - w},${n(cy + h * 0.12)} '
  'C${cx - w},${n(cy - h * 0.5)} ${n(cx - w * 0.62)},${n(cy - h)} $cx,${n(cy - h)}Z',
);

/// A pointed ear leaning outwards, its base on the skull.
List<Mark> ear(CreatureColors p, num cx, num cy, int s, num w, num h, num lean, [Color? inner]) {
  Path b(double k, double g) => svgPath(
    'M${n(cx - s * w * 0.5 * k)},${n(cy + (1 - k) * -6)} C${n(cx - s * w * 0.35 * k)},'
    '${n(cy - h * 0.55 * g)} ${n(cx + s * lean * 0.6)},${n(cy - h * 0.92 * g)} ${n(cx + s * lean)},'
    '${n(cy - h * g)} C${n(cx + s * (lean + w * 0.35 * k))},${n(cy - h * 0.6 * g)} '
    '${n(cx + s * w * 0.75 * k)},${n(cy - h * 0.25)} ${n(cx + s * w * 0.6 * k)},${n(cy + 6 * k)}Z',
  );
  return [shape(b(1, 1), p.body, p), fillOnly(b(0.55, 0.82), inner ?? p.light)];
}

/// A rectangle.
Path rect(num x, num y, num w, num h) =>
    Path()..addRect(Rect.fromLTWH(x.toDouble(), y.toDouble(), w.toDouble(), h.toDouble()));

/// The crack across an egg about to hatch: a zigzag at [y], [w] wide on each side.
List<Mark> crack(CreatureColors p, num y, num w) {
  final d = svgPath(
    'M${-w},${y + 3} L${n(-w * 0.62)},${y + 11} L${n(-w * 0.3)},$y L${n(w * 0.02)},${y + 13} '
    'L${n(w * 0.34)},${y + 1} L${n(w * 0.64)},${y + 11} L$w,${y + 2}',
  );
  return [lineOf(d, p.light, 8), lineOf(d, ink, 3)];
}
