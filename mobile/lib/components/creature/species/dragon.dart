import 'dart:math' as math;

import '../drawing.dart';
import '../marks.dart';
import '../outfit.dart';
import '../sleeping.dart';
import '../svg_path.dart';

// The dragon: slender, wingless, with horns and fins, from a tall scaled egg (ADR 0016, 0036).

class DragonShape {
  const DragonShape({
    required this.hy,
    required this.hw,
    required this.hh,
    required this.neck,
    required this.sh,
    required this.shY,
    required this.hip,
    required this.th,
    required this.foot,
    required this.aw,
    required this.al,
    required this.erx,
    required this.ery,
  });
  final double hy, hw, hh, neck, sh, shY, hip, th, foot, aw, al, erx, ery;
}

/// From baby to adult.
const dragonShapes = [
  DragonShape(
    hy: -70,
    hw: 41,
    hh: 34,
    neck: 15,
    sh: 18,
    shY: -36,
    hip: 24,
    th: 13,
    foot: 10,
    aw: 5,
    al: 9,
    erx: 8.5,
    ery: 10.5,
  ),
  DragonShape(
    hy: -94,
    hw: 39,
    hh: 33,
    neck: 12,
    sh: 18,
    shY: -52,
    hip: 25,
    th: 17,
    foot: 10,
    aw: 5,
    al: 12,
    erx: 8.2,
    ery: 10.5,
  ),
  DragonShape(
    hy: -126,
    hw: 37,
    hh: 32,
    neck: 11,
    sh: 21,
    shY: -74,
    hip: 30,
    th: 24,
    foot: 11.5,
    aw: 5.4,
    al: 16,
    erx: 7.8,
    ery: 10,
  ),
  DragonShape(
    hy: -160,
    hw: 36,
    hh: 31,
    neck: 11,
    sh: 25,
    shY: -96,
    hip: 36,
    th: 31,
    foot: 13,
    aw: 6,
    al: 20,
    erx: 7.6,
    ery: 9.8,
  ),
];

const _tails = [
  'M14,-18 C32,-8 46,-14 50,-30 C40,-28 30,-30 18,-32Z',
  'M16,-16 C46,0 74,-18 70,-54 C62,-34 44,-28 20,-34Z',
  'M18,-18 C62,4 100,-22 92,-78 C84,-48 58,-32 22,-42Z',
  'M18,-16 C70,14 128,-14 116,-76 C112,-98 98,-108 84,-122 C86,-104 94,-88 90,-70 C84,-42 52,-36 22,-52Z',
];
const _fins = <List<(double, double, double)>>[
  [],
  [],
  [(82, -26, 128), (91, -48, 102)],
  [(101, -19, 135), (114, -43, 106), (115, -72, 80)],
];

/// Where the dragon's head is at [age], for its accessories.
Head dragonHead(int age) {
  final o = dragonShapes[age];
  return Head(0, o.hy, o.hw, o.hh, eyesY: o.hy + o.hh * 0.1, eyesGap: o.hw * 0.47);
}

/// [sleepingHead]: only the head, eyes closed, to rest on the paws of the sleeping pose (the neck
/// accessory is hidden).
List<Mark> dragon(
  CreatureColors p,
  int age, [
  Outfit outfit = Outfit.none,
  bool sleepingHead = false,
]) {
  final o = dragonShapes[age];
  final hy = o.hy, hw = o.hw, hh = o.hh;
  final s = <Mark>[
    for (final (x, y, a) in _fins[age])
      shape(
        svgPath('M-10,6 Q-5,-3 -3,-14 Q5,-6 10,6Z'),
        p.dark,
        p,
        shade: false,
        sw: 1.5,
        moves: [Translate(x, y), Rotate(a), Scale(age == 3 ? 1.15 : 0.95)],
      ),
    // The tail, with its scales.
    shape(
      svgPath(_tails[age]),
      p.body,
      p,
      inner: [
        for (final t in const [0.2, 0.4, 0.6, 0.8])
          () {
            final x = 20 + t * const [30, 50, 70, 90][age];
            final y = -20 - t * const [10, 30, 45, 60][age];
            return lineOf(
              svgPath('M${n(x - 4)},${n(y)} Q${n(x)},${n(y - 5)} ${n(x + 4)},${n(y)}'),
              p.dark,
              1.6,
              0.35,
            );
          }(),
      ],
    ),
  ];
  // Horns: behind the head, but over a hat at the small stage, or the hat would hide them.
  final horns = <Mark>[];
  if (age >= 1) {
    final h = const [0, 16, 30, 46][age], bx = hw * 0.42, by = hy - hh * 0.8;
    for (final x in sides) {
      horns.add(
        shape(
          svgPath(
            'M${(bx - 6) * x},${by + 4} C${(bx - 4) * x},${by - h * 0.6} ${(bx + h * 0.1) * x},'
            '${by - h * 0.8} ${(bx + h * 0.45) * x},${by - h} C${(bx + h * 0.3) * x},${by - h * 0.5} '
            '${(bx + 8) * x},${by - h * 0.3} ${(bx + 8) * x},${by + 8}Z',
          ),
          p.light,
          p,
        ),
      );
    }
  }
  final hornsOverHat = age == 1 && outfit.hat.isNotEmpty;
  // The horns and the ear fins lie behind the body: they are part of the head all the same.
  final behindStart = s.length;
  if (!hornsOverHat) s.addAll(horns);
  // Ear fins.
  for (final x in sides) {
    final k = const [0.55, 0.75, 1, 1.25][age], bx = hw * 0.86, by = hy - 2;
    String q(num a, num b) => '${n((bx + a * k) * x)},${n(by + b * k)}';
    s
      ..add(
        shape(
          svgPath(
            'M${q(-6, -12)} Q${q(12, -22)} ${q(30, -24)} Q${q(25, -14)} ${q(22, -10)} '
            'Q${q(28, -8)} ${q(31, -3)} Q${q(22, 0)} ${q(17, 3)} Q${q(20, 7)} ${q(20, 12)} '
            'Q${q(6, 14)} ${q(-6, 10)}Z',
          ),
          p.dark,
          p,
          shade: false,
          sw: 1.5,
        ),
      )
      ..add(
        lineOf(
          svgPath(
            'M${q(2, -7)} L${q(20, -17)} M${q(3, -2)} L${q(21, -4)} M${q(3, 4)} L${q(13, 7)}',
          ),
          p.body,
          2,
          0.7,
        ),
      );
  }
  final behindEnd = s.length;
  // Legs.
  for (final x in sides) {
    final lx = o.hip * 0.72;
    s
      ..add(shape(ellipse(lx * x, -o.th, o.hip * 0.5, o.th * 0.95), p.body, p))
      ..add(
        shape(
          svgPath(
            'M${(lx - o.foot * 0.8) * x},0 C${(lx - o.foot) * x},-12 ${(lx + o.foot) * x},-12 '
            '${(lx + o.foot * 1.15) * x},0Z',
          ),
          p.body,
          p,
        ),
      );
  }
  // Body and neck, with belly plates.
  final ny = hy + hh * 0.5, hipY = -o.th * 1.35, shY = o.shY;
  final bw = o.hip * 0.62, nb = o.neck * 0.62;
  final from = hy + hh + 8, count = const [0, 2, 4, 6][age];
  s.add(
    shape(
      svgPath(
        'M${-o.neck},$ny C${-o.neck},${n((ny + shY) / 2)} ${-o.sh},${shY - 10} ${-o.sh},$shY '
        'C${-o.sh},${shY + 14} ${-o.hip},${hipY - 18} ${-o.hip},$hipY C${-o.hip},-8 ${-o.hip * 0.5},-5 0,-5 '
        'C${o.hip * 0.5},-5 ${o.hip},-8 ${o.hip},$hipY C${o.hip},${hipY - 18} ${o.sh},${shY + 14} ${o.sh},$shY '
        'C${o.sh},${shY - 10} ${o.neck},${n((ny + shY) / 2)} ${o.neck},${ny}Z',
      ),
      p.body,
      p,
      inner: [
        fillOnly(
          svgPath(
            'M${-nb},$ny C${-nb},$shY ${-bw},${hipY - 20} ${-bw},$hipY C${-bw},-11 $bw,-11 $bw,$hipY '
            'C$bw,${hipY - 20} $nb,$shY $nb,${ny}Z',
          ),
          p.light,
        ),
        for (var i = 0; i < count; i++)
          () {
            final t = (i + 0.5) / count;
            final y = from + (-16 - from) * t, w = nb + (bw - nb) * math.min(1, t * 1.3);
            return lineOf(
              svgPath('M${n(-w * 0.7)},${n(y)} Q0,${n(y + 4)} ${n(w * 0.7)},${n(y)}'),
              p.dark,
              1.8,
              0.28,
            );
          }(),
      ],
    ),
  );
  // Arms.
  for (final x in sides) {
    s.add(
      shape(
        ellipse(0, 0, o.aw, o.al),
        p.body,
        p,
        moves: [Translate((o.sh + 1) * x, shY + o.al * 0.75), Rotate(-22.0 * x)],
      ),
    );
  }
  if (!sleepingHead) s.addAll(outfit.neck);
  final headStart = s.length;
  // Head, crest and face.
  s.add(
    shape(
      face(0, hy, hw, hh),
      p.body,
      p,
      inner: [
        fillOnly(ellipse(0, hy + hh * 0.95, hw * 0.6, hh * 0.5), p.light),
        shine(-hw * 0.52, hy - hh * 0.52, hw * 0.2, hh * 0.12),
      ],
    ),
  );
  // The crest, tucked under a hat.
  if (outfit.hat.isEmpty) {
    s.add(
      Group(
        [
          Translate(0, hy - hh),
          Scale(const [0.75, 0.9, 1.05, 1.2][age]),
        ],
        [
          shape(
            svgPath(
              age < 2
                  ? 'M-7,4 C-6,-6 -3,-12 2,-16 C6,-10 7,-4 7,4 Q0,9 -7,4Z'
                  : 'M-13,5 C-15,-3 -14,-8 -11,-13 C-8,-9 -6,-7 -5,-5 C-5,-13 -3,-19 1,-24 C5,-18 6,-12 '
                        '6,-5 C8,-7 10,-10 12,-13 C15,-7 15,-2 13,5 Q0,16 -13,5Z',
            ),
            p.dark,
            p,
            shade: false,
            sw: 1.5,
          ),
        ],
      ),
    );
  }
  s
    ..addAll(
      sleepingHead
          ? closedEyes(0, hy + hh * 0.1, hw * 0.47, o.erx, age)
          : eyes(p, 0, hy + hh * 0.1, hw * 0.47, o.erx, o.ery, age),
    )
    ..addAll(cheeks(0, hy + hh * 0.5, hw * 0.74, hw * 0.14))
    ..addAll([for (final x in sides) fillOnly(ellipse(2.6 * x, hy + hh * 0.47, 1.2, 1.2), p.dark)])
    ..addAll(smile(0, hy + hh * 0.62, 6))
    ..addAll(outfit.hat)
    ..addAll(hornsOverHat ? horns : const [])
    ..addAll(outfit.face);
  return sleepingHead ? [...s.sublist(behindStart, behindEnd), ...s.sublist(headStart)] : s;
}

/// The tall pointed egg covered in scales.
List<Mark> dragonEgg(CreatureColors p) {
  final scales = <Mark>[];
  for (var r = 0; r < 8; r++) {
    for (var i = -3; i <= 3; i++) {
      final x = i * 22 + (r.isOdd ? 11 : 0), y = -130 + r * 17;
      if ((r * 2 + i * 3 + 14) % 7 == 0) {
        scales.add(
          fillOnly(
            svgPath(
              'M${x - 11},$y Q${x - 11},${y + 13} $x,${y + 17} Q${x + 11},${y + 13} ${x + 11},$y '
              'Q$x,${y - 8} ${x - 11},${y}Z',
            ),
            p.light,
            0.75,
          ),
        );
      }
      scales.add(
        lineOf(
          svgPath(
            'M${x - 11},$y Q${x - 11},${y + 13} $x,${y + 17} Q${x + 11},${y + 13} ${x + 11},$y',
          ),
          p.dark,
          2,
          0.45,
        ),
      );
    }
  }
  return [
    shape(
      svgPath(
        'M0,-128 C26,-128 47,-80 47,-48 C47,-17 28,0 0,0 C-28,0 -47,-17 -47,-48 C-47,-80 -26,-128 0,-128Z',
      ),
      p.body,
      p,
      dx: -8,
      dy: -6,
      inner: [...scales, shine(-19, -94, 5, 13, 22)],
    ),
  ];
}

/// The dragon asleep: spines on its back, a crescent tail, fins at its tip once older.
const dragonSleep = [
  SleepShape(
    len: 26,
    h: 29,
    thigh: 11,
    pw: 8,
    ph: 5,
    tail: 34,
    tailBase: 11,
    marks: 2,
    markSize: 0.7,
  ),
  SleepShape(
    len: 46,
    h: 35,
    thigh: 12.5,
    pw: 9,
    ph: 5.5,
    tail: 48,
    tailBase: 13,
    marks: 3,
    markSize: 0.85,
  ),
  SleepShape(len: 70, h: 43, thigh: 15, pw: 10, ph: 6, tail: 66, tailBase: 16, marks: 4, fins: 2),
  SleepShape(
    len: 94,
    h: 51,
    thigh: 18,
    pw: 11,
    ph: 6.5,
    tail: 86,
    tailBase: 19,
    marks: 5,
    markSize: 1.15,
    fins: 3,
  ),
];
