import '../drawing.dart';
import '../marks.dart';
import '../outfit.dart';
import '../sleeping.dart';
import '../svg_path.dart';

// The feline: seated, with a big plume tail, from a round tabby egg (ADR 0016, 0036).

class FelineShape {
  const FelineShape(
    this.age, {
    required this.hy,
    required this.hw,
    required this.hh,
    required this.neck,
    required this.sh,
    required this.hip,
    required this.hipR,
    required this.leg,
    required this.lw,
    required this.ew,
    required this.eh,
    required this.el,
    required this.erx,
    required this.ery,
  });
  final int age;
  final double hy, hw, hh, neck, sh, hip, hipR, leg, lw, ew, eh, el, erx, ery;
}

/// From baby to adult.
const felineShapes = [
  FelineShape(
    0,
    hy: -64,
    hw: 42,
    hh: 35,
    neck: 16,
    sh: 22,
    hip: 21,
    hipR: 12,
    leg: 7.5,
    lw: 7,
    ew: 22,
    eh: 26,
    el: 9,
    erx: 8.5,
    ery: 10.5,
  ),
  FelineShape(
    1,
    hy: -88,
    hw: 41,
    hh: 34,
    neck: 13,
    sh: 22,
    hip: 22,
    hipR: 16,
    leg: 8,
    lw: 7,
    ew: 23,
    eh: 38,
    el: 13,
    erx: 8.2,
    ery: 10.5,
  ),
  FelineShape(
    2,
    hy: -118,
    hw: 39,
    hh: 33,
    neck: 13,
    sh: 25,
    hip: 25,
    hipR: 21,
    leg: 8.5,
    lw: 7.5,
    ew: 23,
    eh: 47,
    el: 16,
    erx: 7.8,
    ery: 10,
  ),
  FelineShape(
    3,
    hy: -150,
    hw: 38,
    hh: 33,
    neck: 14,
    sh: 29,
    hip: 28,
    hipR: 26,
    leg: 9.5,
    lw: 8.5,
    ew: 23,
    eh: 56,
    el: 20,
    erx: 7.6,
    ery: 9.8,
  ),
];

const _tails = [
  'M14,-8 C34,0 50,-10 47,-26 C45,-38 34,-38 31,-28 C29,-20 22,-18 14,-20Z',
  'M18,-8 C48,2 74,-14 72,-44 C71,-62 58,-70 50,-62 C56,-50 46,-30 20,-26Z',
  'M20,-8 C62,6 98,-20 94,-66 C92,-92 76,-108 58,-104 C72,-90 68,-66 54,-50 C44,-38 32,-32 22,-30Z',
  'M22,-8 C76,10 122,-26 118,-84 C115,-124 92,-148 62,-146 C84,-130 88,-102 72,-78 C58,-56 40,-42 24,-36Z',
];
const _strands = [
  '',
  'M34,-12 C52,-16 62,-30 61,-48',
  'M40,-12 C66,-18 82,-42 80,-74',
  'M46,-12 C80,-20 104,-54 99,-98 M50,-26 C76,-40 92,-68 88,-104',
];
const _tailTips = [(46, -34, 9), (70, -62, 13), (88, -98, 18), (104, -134, 24)];

/// Where the feline's head is at [age], for its accessories.
Head felineHead(int age) {
  final o = felineShapes[age];
  return Head(0, o.hy, o.hw, o.hh, eyesY: o.hy + o.hh * 0.08, eyesGap: o.hw * 0.46);
}

/// [sleepingHead]: only the head, eyes closed, to rest on the paws of the sleeping pose (the neck
/// accessory is hidden).
List<Mark> feline(
  CreatureColors p,
  int stageAge, [
  Outfit outfit = Outfit.none,
  bool sleepingHead = false,
]) {
  final o = felineShapes[stageAge];
  final age = o.age, hy = o.hy, hw = o.hw, hh = o.hh;
  final tip = _tailTips[age];
  final s = <Mark>[
    shape(
      svgPath(_tails[age]),
      p.body,
      p,
      dx: -7,
      dy: -6,
      inner: [fillOnly(ellipse(tip.$1, tip.$2, tip.$3, tip.$3), p.light)],
    ),
    if (_strands[age].isNotEmpty) lineOf(svgPath(_strands[age]), p.dark, 2.2, 0.4),
    // Haunches and hind paws.
    for (final x in sides) ...[
      shape(ellipse(o.hip * x, -o.hipR * 1.05, o.hipR * 0.85, o.hipR * 1.05), p.body, p),
      shape(ellipse((o.hip + 5) * x, -5, o.hipR * 0.62, 5.5), p.body, p),
    ],
  ];
  // Body.
  final ny = hy + hh * 0.55;
  final legX = o.leg + o.lw;
  s.add(
    shape(
      svgPath(
        'M${-o.neck},$ny C${-o.neck},${n(ny * 0.84)} ${-o.sh},${n(ny * 0.8)} ${-o.sh},${n(ny * 0.6)} '
        'C${-o.sh},${n(ny * 0.42)} ${-legX - 1},${n(ny * 0.34)} ${-legX},-4 L$legX,-4 '
        'C${legX + 1},${n(ny * 0.34)} ${o.sh},${n(ny * 0.42)} ${o.sh},${n(ny * 0.6)} '
        'C${o.sh},${n(ny * 0.8)} ${o.neck},${n(ny * 0.84)} ${o.neck},${ny}Z',
      ),
      p.body,
      p,
    ),
  );
  // Front legs.
  s.add(lineOf(svgPath('M0,${n(ny * 0.36)} L0,-5'), p.dark, 2.2));
  for (final x in sides) {
    s.add(shape(ellipse(o.leg * x, -4.5, o.lw * 1.35, 5.5), p.body, p));
  }
  // Chest fur.
  final c = o.sh * 0.72, b = ny * 0.5;
  s.add(
    fillOnly(
      age == 0
          ? ellipse(0, ny * 0.62, c * 0.8, -ny * 0.2)
          : svgPath(
              'M${-o.neck * 0.85},$ny C${-c},${ny + 12} ${-c},${n(b - 14)} ${n(-c * 0.75)},${n(b - 4)} '
              'L${n(-c * 0.45)},${n(b - 7)} L${n(-c * 0.3)},${n(b + 6)} L0,${n(b + 1)} '
              'L${n(c * 0.3)},${n(b + 6)} L${n(c * 0.45)},${n(b - 7)} L${n(c * 0.75)},${n(b - 4)} '
              'C$c,${n(b - 14)} $c,${ny + 12} ${o.neck * 0.85},${ny}Z',
            ),
      p.light,
    ),
  );
  if (!sleepingHead) s.addAll(outfit.neck);
  final headStart = s.length;
  // Head.
  for (final x in sides) {
    s.addAll(ear(p, hw * 0.6 * x, hy - hh * 0.62, x, o.ew, o.eh, o.el));
  }
  if (age >= 2) {
    for (final x in sides) {
      s.add(
        shape(
          svgPath(
            'M${hw * 0.8 * x},${hy - 2} Q${(hw + 4) * x},${hy + 8} ${(hw + 6 + age * 2) * x},${hy + 13} '
            'Q${(hw + 2) * x},${hy + 17} ${hw * 0.9 * x},${hy + 18} Q${hw * 0.95 * x},${hy + 23} '
            '${(hw - 1 + age) * x},${hy + 27} Q${hw * 0.7 * x},${hy + 27} ${hw * 0.5 * x},${hy + hh * 0.75}Z',
          ),
          p.body,
          p,
          shade: false,
        ),
      );
    }
  }
  s.add(
    shape(
      face(0, hy, hw, hh),
      p.body,
      p,
      inner: [
        fillOnly(ellipse(0, hy + hh * 0.85, hw * 0.62, hh * 0.52), p.light),
        shine(-hw * 0.52, hy - hh * 0.52, hw * 0.2, hh * 0.12),
      ],
    ),
  );
  // Forelock, tucked under a hat.
  if (outfit.hat.isEmpty) {
    s.add(
      Group(
        [
          Translate(0, hy - hh),
          Scale(const [0.7, 0.9, 1.05, 1.25][age]),
        ],
        [
          shape(
            svgPath(
              'M-9,5 C-12,-8 -2,-20 12,-18 C7,-14 7,-11 9,-8 C14,-10 19,-8 21,-4 C14,-3 12,4 7,10 '
              'C5,5 2,4 0,12 C-3,7 -6,6 -9,5Z',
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
          ? closedEyes(0, hy + hh * 0.08, hw * 0.46, o.erx, age)
          : eyes(p, 0, hy + hh * 0.08, hw * 0.46, o.erx, o.ery, age),
    )
    ..addAll(cheeks(0, hy + hh * 0.48, hw * 0.72, hw * 0.14))
    ..addAll(muzzle(0, hy + hh * 0.62, 5.5))
    ..addAll(outfit.hat)
    ..addAll(outfit.face);
  return sleepingHead ? s.sublist(headStart) : s;
}

/// The round egg: tabby stripes curling in from both sides, a small fur tuft on top.
List<Mark> felineEgg(CreatureColors p) {
  List<Mark> stripes(double y, double len, double h) => [
    for (final x in sides)
      fillOnly(
        svgPath(
          'M${60 * x},${y - h} Q${(60 - len * 0.6) * x},${y - h * 0.8} ${(56 - len) * x},${y + 4} '
          'Q${(60 - len * 0.5) * x},${y + h * 0.9} ${60 * x},${y + h}Z',
        ),
        p.body,
      ),
  ];
  return [
    Group(
      const [Translate(0, -107), Scale(0.95)],
      [
        shape(
          svgPath(
            'M-9,5 C-12,-8 -2,-20 12,-18 C7,-14 7,-11 9,-8 C14,-10 19,-8 21,-4 C14,-3 12,4 7,10 L-6,9Z',
          ),
          p.dark,
          p,
          shade: false,
          sw: 1.5,
        ),
      ],
    ),
    shape(
      svgPath(
        'M0,-112 C30,-112 51,-76 51,-47 C51,-17 30,0 0,0 C-30,0 -51,-17 -51,-47 C-51,-76 -30,-112 0,-112Z',
      ),
      p.light,
      p,
      dx: -8,
      dy: -6,
      inner: [
        ...stripes(-66, 27, 7),
        ...stripes(-42, 36, 8),
        ...stripes(-18, 27, 7),
        fillOnly(
          svgPath(
            'M-6,-120 L6,-120 Q6,-96 0,-86 Q-6,-96 -6,-120Z M-22,-116 L-12,-116 Q-11,-100 -15,-92 '
            'Q-21,-100 -22,-116Z M22,-116 L12,-116 Q11,-100 15,-92 Q21,-100 22,-116Z',
          ),
          p.body,
        ),
        shine(-25, -80, 6, 13, 24),
      ],
    ),
  ];
}

/// The feline asleep: a smooth back, a long thick tail curling at its tip.
const felineSleep = [
  SleepShape(len: 26, h: 28, thigh: 10.5, pw: 9, ph: 5.2, tail: 44, tailBase: 10),
  SleepShape(len: 44, h: 33, thigh: 12, pw: 9.5, ph: 5.5, tail: 58, tailBase: 11.5),
  SleepShape(len: 66, h: 40, thigh: 14.5, pw: 10.5, ph: 6, tail: 76, tailBase: 13),
  SleepShape(len: 88, h: 47, thigh: 17, pw: 11.5, ph: 6.5, tail: 94, tailBase: 14.5),
];
