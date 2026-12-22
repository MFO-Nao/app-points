import 'dart:math' as math;
import 'dart:ui';

import 'drawing.dart';
import 'marks.dart';
import 'outfit.dart';
import 'svg_path.dart';

// A creature asleep (ADR 0028): on its belly, chin on its front paws, eyes closed, its body
// stretched out on the side down to the tail. The pose of the web app's SleepingPose
// (docs/reference/sommeil.html), drawn in option B's flat shapes (ADR 0036), around the real head of
// each stage. Ground at y = 0.

/// The lying body of a species at a stage, sized from the standing one: how far it runs past the
/// head, the height of the back, the hind thigh, the front paws and the tail.
class SleepShape {
  const SleepShape({
    required this.len,
    required this.h,
    required this.thigh,
    required this.pw,
    required this.ph,
    required this.tail,
    this.tailBase = 0,
    this.marks = 0,
    this.markSize = 1,
    this.fins = 0,
  });

  /// Body past the head, height of the back and radius of the hind thigh.
  final double len, h, thigh;

  /// Half width and half height of a paw (a hoof for the fawn).
  final double pw, ph;

  /// Length of the tail (its scale for the fawn), and its width where it leaves the body.
  final double tail, tailBase;

  /// Spines (dragon) or spots (fawn) along the back, and the size of the spines.
  final int marks;
  final double markSize;

  /// Fins at the tip of the dragon's tail.
  final int fins;
}

/// A sleeping drawing, and where its « z » rise from: above the top right of the head.
typedef Sleeping = ({List<Mark> marks, Offset zzz});

/// Half width given to the head, whatever its stage: the body starts behind it.
const _headHalf = 40.0;
const _shadow = Color(0xFF888780);
const _spine = 'M-6,3 Q-3,-4 0,-10 Q3,-4 6,3Z';
const _fin = 'M-8,5 Q-4,-3 -1,-13 Q5,-5 8,5Z';
const _fawnTail = 'M0,-6 C10,-22 23,-29 29,-23 C26,-6 14,4 2,6Z';

typedef _Curve = List<Offset>;

Offset _bezier(_Curve q, double u) {
  double at(double a, double b, double c, double d) =>
      math.pow(1 - u, 3) * a +
      3 * math.pow(1 - u, 2) * u * b +
      3 * (1 - u) * u * u * c +
      math.pow(u, 3) * d;
  return Offset(at(q[0].dx, q[1].dx, q[2].dx, q[3].dx), at(q[0].dy, q[1].dy, q[2].dy, q[3].dy));
}

String _pt(Offset p) => '${n(p.dx)},${n(p.dy)}';
String _curve(_Curve q, {required bool first}) =>
    '${first ? 'M${_pt(q[0])} ' : ''}C${_pt(q[1])} ${_pt(q[2])} ${_pt(q[3])}';

/// The loaf-shaped back from [x0] to [x1], flat on the ground, rounded at the rump, and the height
/// of its top at any x.
({Path d, double Function(double x) top}) _back(double x0, double x1, double h) {
  double top(double u) => -h * math.pow(1 - math.pow((2 * u - 1).abs(), 2.4), 1 / 2.4);
  final points = [Offset(x0, -h * 0.98), Offset(x0 + (x1 - x0) * 0.25, -h)];
  for (var i = 0; i <= 40; i++) {
    final u = 0.5 + i / 40 * 0.5;
    points.add(Offset(x0 + (x1 - x0) * u, top(u).toDouble()));
  }
  return (
    d: svgPath('M${n(x0 + 4)},0 L${n(x0)},-4 L${points.map(_pt).join(' L')} L${n(x1 - 2)},0Z'),
    top: (x) => top(math.max(0.5, (x - x0) / (x1 - x0))).toDouble(),
  );
}

/// Two little toe lines on a paw.
Mark _toes(CreatureColors p, double x, double y, double pw, double ph) => lineOf(
  svgPath(
    'M${n(x - pw * 0.3)},${n(y - ph * 0.1)} V${n(y + ph * 0.5)} '
    'M${n(x + pw * 0.3)},${n(y - ph * 0.1)} V${n(y + ph * 0.5)}',
  ),
  p.dark,
  1.5,
  0.35,
);

/// A folded leg ending in its dark hoof, pointing forward (1) or backward (-1).
Mark _hoof(CreatureColors p, double x, double y, double rx, double ry, int flip) => shape(
  ellipse(x, y, rx, ry),
  p.body,
  p,
  inner: [
    fillOnly(rect(flip > 0 ? x + rx * 0.35 : x - rx * 2, y - ry * 2, rx * 1.7, ry * 4), p.dark),
  ],
);

/// Dragon: a crescent tail running along the ground to a sharp tip, fins on top for the older ones.
List<Mark> _dragonTail(CreatureColors p, SleepShape o, double x1) {
  final l = o.tail, h = l * 0.5, t = o.tailBase, bx = x1 - 14;
  final lower = [
    Offset(bx, -1),
    Offset(bx + l * 0.55, 3),
    Offset(bx + l * 0.97, -h * 0.2),
    Offset(bx + l, -h),
  ];
  final upper = [
    Offset(bx + l, -h),
    Offset(bx + l * 0.84, -h * 0.42),
    Offset(bx + l * 0.5, -t * 0.95),
    Offset(bx, -t),
  ];
  final big = o.fins > 2;
  return [
    for (final (i, u) in const [0.62, 0.42, 0.24].take(o.fins).indexed)
      () {
        final a = _bezier(upper, u), b = _bezier(upper, u + 0.01);
        final length = (b - a).distance;
        final nx = -(b.dy - a.dy) / length, ny = (b.dx - a.dx) / length;
        return shape(
          svgPath(_fin),
          p.dark,
          p,
          shade: false,
          sw: 1.5,
          moves: [
            Translate(a.dx - nx * 2, a.dy - ny * 2),
            Rotate(math.atan2(nx, -ny) * 180 / math.pi),
            Scale((big ? 0.95 : 0.8) * (1 - i * 0.14)),
          ],
        );
      }(),
    shape(svgPath('${_curve(lower, first: true)} ${_curve(upper, first: false)}Z'), p.body, p),
  ];
}

/// Feline: a thick tail of even width lying along the ground, its round tip curling up.
List<Mark> _felineTail(CreatureColors p, SleepShape o, double x1) {
  final l = o.tail, w = o.tailBase, bx = x1 - 12, y = -w / 2 - 0.5;
  final d = svgPath(
    'M${n(bx)},${n(y)} C${n(bx + l * 0.4)},${n(y)} ${n(bx + l * 0.72)},${n(y)} '
    '${n(bx + l * 0.86)},${n(y - l * 0.06)} C${n(bx + l * 1.02)},${n(y - l * 0.14)} '
    '${n(bx + l)},${n(y - l * 0.42)} ${n(bx + l * 0.84)},${n(y - l * 0.46)}',
  );
  return [
    Stroke(d, p.dark, w + 2.6 * 2.6),
    Stroke(d, p.body, w),
    // A soft shadow along the underside, like the crescent shadow of the other shapes.
    Group([Translate(w * 0.12, w * 0.22)], [Stroke(d, p.dark, w * 0.34, 0.2)]),
  ];
}

/// The creature of [species] asleep in [p]: its lying body sized by [o], and its [head] (drawn by
/// [headMarks] as it stands, eyes closed) resting its chin on the front paws. Centred on x = 0.
Sleeping sleepingPose(
  String species,
  CreatureColors p,
  SleepShape o,
  Head head,
  List<Mark> headMarks,
) {
  final len = o.len, h = o.h, thigh = o.thigh, pw = o.pw, ph = o.ph;
  final tailReach = species == 'fawn' ? 18.0 : o.tail * 0.95;
  final width = _headHalf * 2 + len + tailReach;
  final hx = -width / 2 + _headHalf;
  final x0 = hx - 6;
  final x1 = hx + _headHalf + len;
  final back = _back(x0, x1, h);
  final count = o.marks;
  double along(int i, double from, double span) =>
      hx + _headHalf * from + len * span * (count == 1 ? 0.5 : i / (count - 1)) + 4;
  final right = x1 + tailReach * 0.8;
  final chin = head.cy + head.ry;
  final lift = ph * 0.9;
  final tx = x1 - thigh * 1.05;
  final ty = -thigh * 0.9;
  final stripes = StringBuffer();
  if (species == 'dragon') {
    for (var x = hx + _headHalf + 6; x < x1 - thigh * 1.6; x += 15) {
      stripes.write('M${n(x)},${n(-h * 0.2)} Q${n(x + 2.5)},${n(-h * 0.1)} ${n(x)},1 ');
    }
  }
  final marks = <Mark>[
    Fill(
      ellipse((hx - _headHalf + right) / 2, 2, (right - hx + _headHalf) / 2 + 6, 6.5),
      _shadow,
      0.2,
    ),
    if (species == 'dragon')
      for (var i = 0; i < count; i++)
        () {
          final x = along(i, 0.75, 0.82);
          final slope = (back.top(x + 1) - back.top(x - 1)) / 2;
          return shape(
            svgPath(_spine),
            p.dark,
            p,
            shade: false,
            sw: 1.6,
            moves: [
              Translate(x, back.top(x) + 2),
              Rotate(math.atan(slope) * 180 / math.pi),
              Scale(o.markSize),
            ],
          );
        }(),
    if (species == 'dragon') ..._dragonTail(p, o, x1),
    if (species == 'feline') ..._felineTail(p, o, x1),
    if (species == 'fawn')
      shape(
        svgPath(_fawnTail),
        p.light,
        p,
        moves: [Translate(x1 - 10, -h * 0.72), const Rotate(-8), Scale(o.tail)],
      ),
    shape(
      back.d,
      p.body,
      p,
      inner: [
        fillOnly(
          svgPath(
            'M${n(x0 - 4)},${n(-h * 0.12)} C${n(x0 + len * 0.5)},${n(-h * 0.2)} '
            '${n(x1 - thigh)},${n(-h * 0.2)} ${n(x1 + 6)},${n(-h * 0.04)} L${n(x1 + 6)},6 '
            'L${n(x0 - 4)},6Z',
          ),
          p.light,
        ),
        if (species == 'fawn')
          for (var i = 0; i < count; i++)
            () {
              final x = along(i, 0.9, 0.62);
              return Fill(
                ellipse(
                  x,
                  back.top(x) + h * (i.isOdd ? 0.42 : 0.26),
                  2.4 + h * 0.04,
                  1.8 + h * 0.03,
                ),
                white,
                0.85,
              );
            }(),
        if (stripes.isNotEmpty) lineOf(svgPath('$stripes'), p.dark, 1.6, 0.14),
      ],
    ),
    shape(ellipse(tx, ty, thigh, thigh * 0.86), p.body, p),
    if (species == 'fawn')
      _hoof(p, tx + thigh * 0.45, -ph * 0.75, pw * 1.05, ph * 0.85, 1)
    else ...[
      shape(ellipse(tx + thigh * 0.55, -ph * 0.75, pw * 1.05, ph * 0.9), p.body, p),
      _toes(p, tx + thigh * 0.55, -ph * 0.75, pw, ph),
    ],
    Group([Translate(hx - head.cx, -chin - lift)], headMarks),
    for (final side in sides)
      if (species == 'fawn')
        _hoof(p, hx + side * 21, -ph, pw, ph, -1)
      else ...[
        shape(ellipse(hx + side * 21, -ph, pw, ph), p.body, p),
        _toes(p, hx + side * 21, -ph, pw, ph),
      ],
  ];
  return (marks: marks, zzz: Offset(hx + head.rx * 0.7, -lift - head.ry * 2 - 8));
}

/// Eyes shut in sleep: a soft downward curve, and its lashes at the outer corner, two once older.
List<Mark> closedEyes(num cx, num y, num gap, num rx, int age) => [
  for (final side in sides)
    ...() {
      final x = cx + gap * side;
      final outer = x + side * rx * 0.92;
      return <Mark>[
        lineOf(
          svgPath('M${n(x - rx)},${n(y)} Q${n(x)},${n(y + rx * 0.9)} ${n(x + rx)},${n(y)}'),
          ink,
          3.6,
        ),
        lineOf(
          svgPath('M${n(outer)},${n(y + 1)} L${n(outer + side * 3.6)},${n(y + 3.4)}'),
          ink,
          2.2,
        ),
        if (age >= 2)
          lineOf(
            svgPath(
              'M${n(outer - side * 2.4)},${n(y + 3.6)} L${n(outer - side * 2.4 + side * 2.6)},${n(y + 6.6)}',
            ),
            ink,
            2.2,
          ),
      ];
    }(),
];
