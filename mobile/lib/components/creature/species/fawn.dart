import '../drawing.dart';
import '../marks.dart';
import '../outfit.dart';
import '../sleeping.dart';
import '../svg_path.dart';

// The fawn: on four legs, growing antlers, from a plump spotted egg (ADR 0016, 0036).

class FawnShape {
  const FawnShape({
    required this.ox,
    required this.legHeight,
    required this.bl,
    required this.bh,
    required this.nl,
    required this.nw,
    required this.hw,
    required this.hh,
    required this.lw,
    required this.ear,
    required this.erx,
    required this.ery,
  });
  final double ox, legHeight, bl, bh, nl, nw, hw, hh, lw, ear, erx, ery;
}

/// From baby to adult.
const fawnShapes = [
  FawnShape(
    ox: 10,
    legHeight: 22,
    bl: 44,
    bh: 28,
    nl: 20,
    nw: 12,
    hw: 37,
    hh: 32,
    lw: 7,
    ear: 0.75,
    erx: 8.2,
    ery: 10,
  ),
  FawnShape(
    ox: 12,
    legHeight: 36,
    bl: 54,
    bh: 30,
    nl: 32,
    nw: 10,
    hw: 35,
    hh: 31,
    lw: 7.5,
    ear: 0.9,
    erx: 7.8,
    ery: 10,
  ),
  FawnShape(
    ox: 14,
    legHeight: 50,
    bl: 68,
    bh: 34,
    nl: 42,
    nw: 10.5,
    hw: 33,
    hh: 30,
    lw: 8.5,
    ear: 1,
    erx: 7.4,
    ery: 9.6,
  ),
  FawnShape(
    ox: 16,
    legHeight: 62,
    bl: 82,
    bh: 39,
    nl: 52,
    nw: 12,
    hw: 32,
    hh: 30,
    lw: 10,
    ear: 1.05,
    erx: 7.2,
    ery: 9.4,
  ),
];

const _antlers = [
  null,
  'M0,0 C0,-8 3,-14 8,-19',
  'M0,0 C-2,-14 4,-28 16,-38 M2,-16 C8,-19 13,-20 19,-19',
  'M0,0 C-6,-22 4,-46 26,-62 M-1,-18 C8,-22 16,-24 25,-22 M6,-38 C14,-42 24,-44 35,-42 M3,-32 C-2,-42 -3,-50 0,-58',
];
const _spots = [(0.5, 0.25), (0.66, 0.18), (0.82, 0.26), (0.58, 0.46), (0.75, 0.44), (0.9, 0.5)];

/// Where the fawn's head is at [age], for its accessories.
Head fawnHead(int age) {
  final o = fawnShapes[age];
  final hx = -o.bl / 2 + o.ox + 2, hy = -o.legHeight - o.bh - o.nl;
  return Head(hx, hy, o.hw, o.hh, eyesY: hy + o.hh * 0.1, eyesGap: o.hw * 0.5);
}

/// [sleepingHead]: only the head, eyes closed, to rest on the paws of the sleeping pose (the neck
/// accessory is hidden).
List<Mark> fawn(
  CreatureColors p,
  int age, [
  Outfit outfit = Outfit.none,
  bool sleepingHead = false,
]) {
  final o = fawnShapes[age];
  final legHeight = o.legHeight, bl = o.bl, bh = o.bh, hw = o.hw, hh = o.hh;
  final x0 = -bl / 2 + o.ox, x1 = bl / 2 + o.ox, yt = -legHeight - bh, yb = -legHeight;
  final hx = x0 + 2, hy = yt - o.nl;
  final hoofTop = n(-5 - legHeight * 0.1);
  final s = <Mark>[
    // Tail.
    shape(
      svgPath(
        'M${x1 - 4},${yt + 6} C${x1 + 6},${yt - 10} ${x1 + 16 + age * 3},${yt - 14 - age * 3} '
        '${x1 + 22 + age * 3},${yt - 8 - age * 3} C${x1 + 20 + age * 2},${yt + 6} ${x1 + 10},${yt + 16} '
        '${x1 - 2},${yt + 18}Z',
      ),
      p.light,
      p,
    ),
  ];

  Mark leg(double x, double top, double w, bool far) {
    final a = w, b = w * 0.62;
    final d =
        'M${n(x - a)},$top C${n(x - a)},${n(top * 0.6)} ${n(x - b)},${n(top * 0.5)} ${n(x - b)},-2 '
        'Q$x,1 ${n(x + b)},-2 C${n(x + b)},${n(top * 0.5)} ${n(x + a)},${n(top * 0.6)} ${n(x + a)},$top';
    return shape(
      svgPath('${d}Z'),
      p.body,
      p,
      line: svgPath(d),
      dx: -4,
      dy: 0,
      inner: [
        if (far) fillOnly(rect(x - 20, top - 5, 40, -top + 8), p.dark, 0.2),
        fillOnly(rect(x - 20, double.parse(hoofTop), 40, 30), p.dark),
      ],
    );
  }

  final w = o.lw, fx = x0 + w * 0.55, bx = x1 - w * 0.5, lt = yb - 4;
  s
    ..add(leg(fx + w * 2.1, lt, w * 0.85, true))
    ..add(leg(bx - w * 2.4, lt, w * 0.85, true));
  // Body, with the light bib, the spots and the hooves.
  final k1 = w * 0.6, nb = hy + o.nl * 0.62, nw = o.nw;
  final body =
      'M${hx - nw},$hy C${hx - nw},${n(nb)} ${n(fx - w - 5)},${n(yt - 2)} ${n(fx - w - 3)},${n(yt + bh * 0.5)} '
      'C${n(fx - w - 1)},$yb ${n(fx - k1)},${n(yb * 0.75)} ${n(fx - k1)},-2 Q${n(fx)},1 ${n(fx + k1)},-2 '
      'C${n(fx + k1)},${n(yb * 0.6)} ${n(fx + w)},${n(yb * 0.9)} ${n(fx + w * 1.5)},$yb '
      'Q${n((fx + bx) / 2)},${yb - 3} ${n(bx - w * 1.9)},${yb - 4} C${n(bx - w * 0.6)},${n(yb * 0.8)} '
      '${n(bx - k1)},${n(yb * 0.6)} ${n(bx - k1)},-2 Q${n(bx)},1 ${n(bx + k1)},-2 '
      'C${n(bx + k1)},${n(yb * 0.6)} ${n(bx + w * 0.9)},${n(yb * 0.8)} ${n(bx + w * 1.15)},${n(yt + bh * 0.55)} '
      'C${n(bx + w * 1.3)},${yt + 3} ${n(bx - 1)},${yt - 2} ${n(x1 - bl * 0.3)},$yt '
      'C${n(x0 + bl * 0.5)},${yt + 3} ${n(hx + nw + 4)},${n(yt)} ${hx + nw},${hy}Z';
  final r = hx + nw * 0.45, e = yt + bh * 0.55;
  s.add(
    shape(
      svgPath(body),
      p.body,
      p,
      dx: -4,
      dy: -4,
      inner: [
        if (age > 0)
          fillOnly(
            svgPath(
              'M${hx - nw - 20},$hy L$r,$hy C$r,$nb ${r + 3},${n(e - 16)} ${r + 2},${n(e - 12)} '
              'L${r - 3},${n(e - 13)} L${r - 6},${n(e - 1)} L${r - 11},${n(e - 5)} L${r - 16},${n(e + 7)} '
              'L${r - 40},${n(e)}Z',
            ),
            p.light,
          ),
        for (final (a, b) in _spots.take(age == 0 ? 3 : 6)) ...[
          fillOnly(
            ellipse(x0 + bl * a + 0.8, yt + bh * b + 0.8, 4 + age * 0.3, 3.2 + age * 0.25),
            p.dark,
            0.18,
          ),
          fillOnly(ellipse(x0 + bl * a, yt + bh * b, 3 + age * 0.3, 2.4 + age * 0.25), p.light),
        ],
        fillOnly(rect(-200, double.parse(hoofTop), 400, 40), p.dark),
      ],
    ),
  );
  if (!sleepingHead) s.addAll(outfit.neck);
  final headStart = s.length;
  // Antlers: behind the head, but over a hat at the small stage, or the hat would hide them.
  final antlers = <Mark>[];
  final antler = _antlers[age];
  if (antler != null) {
    for (final x in sides) {
      final d = svgPath(antler);
      antlers.add(
        Group(
          [Translate(hx + hw * 0.32 * x, hy - hh * 0.82), Scale(x.toDouble(), 1)],
          [lineOf(d, p.dark, 5.5 + 4), lineOf(d, p.light, 5.5 - 0.6)],
        ),
      );
    }
  }
  final antlersOverHat = age == 1 && outfit.hat.isNotEmpty;
  if (!antlersOverHat) s.addAll(antlers);
  // Ears, leaf shaped and horizontal.
  for (final x in sides) {
    final a = o.ear;
    String q(num u, num v) => '${n(hx + (hw * 0.78 + u * a) * x)},${n(hy - hh * 0.35 + v * a)}';
    s
      ..add(
        shape(
          svgPath(
            'M${q(-5, -7)} C${q(8, -20)} ${q(24, -20)} ${q(34, -14)} C${q(28, 0)} ${q(12, 8)} ${q(-4, 6)}Z',
          ),
          p.body,
          p,
        ),
      )
      ..add(
        fillOnly(
          svgPath(
            'M${q(3, -4)} C${q(12, -13)} ${q(20, -14)} ${q(27, -11)} C${q(21, -2)} ${q(12, 2)} ${q(3, 2)}Z',
          ),
          p.light,
        ),
      );
  }
  // Head, forelock and face.
  s.add(
    shape(
      face(hx, hy, hw, hh),
      p.body,
      p,
      inner: [
        fillOnly(ellipse(hx, hy + hh * 0.88, hw * 0.56, hh * 0.5), p.light),
        shine(hx - hw * 0.55, hy - hh * 0.5, hw * 0.18, hh * 0.12),
        for (final (a, b) in const [(-5, 0.62), (5, 0.62), (0, 0.4)])
          fillOnly(ellipse(hx + a, hy - hh * b, 2.3, 2), p.light),
      ],
    ),
  );
  // The forelock, tucked under a hat.
  if (outfit.hat.isEmpty) {
    s.add(
      Group(
        [
          Translate(hx, hy - hh),
          Scale(const [0.75, 0.75, 0.9, 1.0][age]),
        ],
        [
          shape(
            svgPath(
              'M-8,4 C-9,-6 -2,-14 9,-13 C5,-10 6,-7 8,-5 C11,-6 14,-5 15,-2 C10,0 8,4 4,8 C1,4 -4,5 -8,4Z',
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
          ? closedEyes(hx, hy + hh * 0.1, hw * 0.5, o.erx, age)
          : eyes(p, hx, hy + hh * 0.1, hw * 0.5, o.erx, o.ery, age),
    )
    ..addAll(cheeks(hx, hy + hh * 0.5, hw * 0.74, hw * 0.14))
    ..addAll(muzzle(hx, hy + hh * 0.68, 5))
    ..addAll(outfit.hat)
    ..addAll(antlersOverHat ? antlers : const [])
    ..addAll(outfit.face);
  return sleepingHead ? s.sublist(headStart) : s;
}

/// The plump egg with a fawn's white spots, and two leaves sprouting on top.
List<Mark> fawnEgg(CreatureColors p) {
  const dots = [
    (2, -99, 4.5),
    (-13, -85, 5.5),
    (16, -82, 6),
    (-27, -66, 6.5),
    (3, -62, 7),
    (32, -58, 6),
    (-42, -42, 5.5),
    (-14, -44, 7),
    (18, -40, 7),
    (43, -36, 5.5),
  ];
  Mark leaf(int side, double angle) => shape(
    svgPath('M0,0 C2,-12 12,-20 27,-19 C26,-6 15,3 0,0Z'),
    p.body,
    p,
    moves: [const Translate(0, -118), Scale(side * 0.85, 0.85), Rotate(angle)],
    dx: -3,
    dy: -3,
    sw: 2.2,
  );
  return [
    lineOf(svgPath('M0,-110 L0,-119'), p.dark, 4),
    leaf(-1, 4),
    leaf(1, -14),
    shape(
      svgPath(
        'M0,-114 C29,-114 53,-76 53,-46 C53,-16 32,0 0,0 C-32,0 -53,-16 -53,-46 C-53,-76 -29,-114 0,-114Z',
      ),
      p.body,
      p,
      dx: -8,
      dy: -6,
      inner: [
        fillOnly(
          svgPath(
            'M-70,-20 Q-56,-32 -42,-20 Q-28,-32 -14,-20 Q0,-32 14,-20 Q28,-32 42,-20 Q56,-32 70,-20 V10 H-70Z',
          ),
          p.light,
        ),
        for (final (x, y, r) in dots) fillOnly(ellipse(x, y, r, r * 0.85), p.light),
        shine(-29, -76, 5.5, 13, 26),
      ],
    ),
  ];
}

/// The fawn asleep: spots along its back, its little tail up.
const fawnSleep = [
  SleepShape(len: 30, h: 30, thigh: 11, pw: 8.5, ph: 5, tail: 0.75, marks: 3),
  SleepShape(len: 48, h: 35, thigh: 13, pw: 9, ph: 5.3, tail: 0.85, marks: 4),
  SleepShape(len: 70, h: 43, thigh: 15.5, pw: 9.5, ph: 5.6, tail: 0.95, marks: 5),
  SleepShape(len: 92, h: 51, thigh: 18, pw: 10, ph: 6, tail: 1.05, marks: 6),
];
