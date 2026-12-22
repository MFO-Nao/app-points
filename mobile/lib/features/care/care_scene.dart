import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../components/creature/svg_path.dart';
import '../../config/theme.dart';

// What the care adds to the creature's scene (ADR 0028), as the web app's CareRow, Poops,
// CarePoints and NightSky.

const _coral = Color(0xFFF0997B);
const _star = Color(0xFFFAC775);

final _bowl = svgPath('M4,15 H28 C28,23 23,28 16,28 C9,28 4,23 4,15Z');
final _food = svgPath('M10,15 C10,10 13,8 16,9 C18,6 23,7 23,12 L23,15');
final _moon = svgPath(
  'M20,5 C13,6 9,11 9,17 C9,23 14,28 20,28 C23,28 25,27 27,25 C20,25 15,20 15,14 C15,10 17,7 '
  '20,5Z',
);
final _rays = svgPath(
  'M16,3 V6 M16,26 V29 M3,16 H6 M26,16 H29 M6.8,6.8 L9,9 M23,23 L25.2,25.2 M6.8,25.2 L9,23 '
  'M23,9 L25.2,6.8',
);

enum _Icon { bowl, moon, sun }

class _IconPainter extends CustomPainter {
  const _IconPainter(this.icon, this.line);
  final _Icon icon;
  final Color line;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 32);
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.2
      ..strokeJoin = StrokeJoin.round
      ..strokeCap = StrokeCap.round
      ..color = line;
    void shape(Path path, Color fill) => canvas
      ..drawPath(path, Paint()..color = fill)
      ..drawPath(path, stroke);
    switch (icon) {
      case _Icon.bowl:
        shape(_food, _star);
        shape(_bowl, _coral);
      case _Icon.moon:
        shape(_moon, _star);
      case _Icon.sun:
        canvas.drawPath(_rays, stroke);
        shape(Path()..addOval(Rect.fromCircle(center: const Offset(16, 16), radius: 6.5)), _star);
    }
  }

  @override
  bool shouldRepaint(_IconPainter oldDelegate) =>
      oldDelegate.icon != icon || oldDelegate.line != line;
}

/// A round care button of the scene: a 48 px disc, named below. Unavailable, it stays greyed.
class _CareButton extends StatelessWidget {
  const _CareButton({
    required this.icon,
    required this.label,
    required this.onPressed,
    this.name,
    this.unavailable = false,
    this.busy = false,
  });

  final _Icon icon;
  final String label;

  /// What VoiceOver reads, when it says more than the word.
  final String? name;
  final bool unavailable;
  final bool busy;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final tones = EcloTones.of(context);
    final off = unavailable || busy;
    return Semantics(
      button: true,
      enabled: !off,
      label: name ?? label,
      excludeSemantics: true,
      onTap: off ? null : onPressed,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: off ? null : onPressed,
        child: Opacity(
          opacity: off ? 0.45 : 1,
          child: SizedBox(
            width: 64,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: tones.surface,
                    shape: BoxShape.circle,
                    boxShadow: const [
                      BoxShadow(color: Color(0x14000000), blurRadius: 3, offset: Offset(0, 1)),
                    ],
                  ),
                  child: SizedBox.square(
                    dimension: 48,
                    child: Padding(
                      padding: const EdgeInsets.all(8),
                      child: CustomPaint(painter: _IconPainter(icon, tones.foreground)),
                    ),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  label,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: tones.foreground,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The creature's care, in its scene: « Nourrir » on the left feeds it, then waits, greyed, while
/// it is full; « Dormir » on the right puts it to bed, and becomes « Réveiller » in the same place.
/// What they say (full, errors) is written under the scene.
class CareRow extends StatelessWidget {
  const CareRow({
    super.key,
    required this.ready,
    required this.failed,
    required this.full,
    required this.busy,
    required this.onFeed,
    required this.asleep,
    required this.sleepReady,
    required this.onSleep,
  });

  /// The meals are read: until then, « Nourrir » waits, busy.
  final bool ready;

  /// The meals could not be read: « Nourrir » waits, and the scene says so below.
  final bool failed;
  final bool full;
  final bool busy;
  final VoidCallback onFeed;

  /// The creature sleeps: « Nourrir » is hidden, and « Dormir » becomes « Réveiller ».
  final bool asleep;

  /// The sleeps are read: until then, « Dormir » waits, busy.
  final bool sleepReady;
  final VoidCallback onSleep;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: 'Soins',
    explicitChildNodes: true,
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!asleep)
          _CareButton(
            icon: _Icon.bowl,
            label: 'Nourrir',
            name: full ? 'Nourrir, indisponible : ventre plein' : null,
            unavailable: full,
            busy: busy || (!ready && !failed),
            onPressed: onFeed,
          ),
        const Spacer(),
        _CareButton(
          icon: asleep ? _Icon.sun : _Icon.moon,
          label: asleep ? 'Réveiller' : 'Dormir',
          busy: !sleepReady,
          onPressed: onSleep,
        ),
      ],
    ),
  );
}

const _shadow = Color(0xFF888780);
const _stinkColor = Color(0xFF8B8A82);
const _poopBody = Color(0xFFA06A43);
const _poopDark = Color(0xFF6B4226);
final _poop = svgPath(
  'M8,50 C2,50 2,38 12,37 C8,30 16,24 22,26 C20,18 28,12 34,16 C33,8 42,6 44,14 C50,16 50,24 '
  '46,27 C54,28 56,38 50,40 C58,42 58,50 52,50Z',
);
final _poopLines = svgPath(
  'M14,44 C22,46 38,46 48,44 M18,33 C26,35 36,35 44,33 M27,22 C31,23 36,23 40,21',
);
final _stink = svgPath(
  'M18,-2 C14,-8 22,-12 18,-18 C14,-24 20,-27 19,-30 M30,-2 C26,-8 34,-12 30,-18 C26,-24 32,-27 '
  '31,-30 M42,-2 C38,-8 46,-12 42,-18 C38,-24 44,-27 43,-30',
);
final _spark = svgPath('M0,-10 C1,-3 3,-1 10,0 C3,1 1,3 0,10 C-1,3 -3,1 -10,0 C-3,-1 -1,-3 0,-10Z');

/// How long a cleaned poop spins away.
const _spin = Duration(milliseconds: 800);
const _stinkPeriod = Duration(seconds: 2);

/// Where each poop stands, by its slot: on the ground, left then right of the creature (a share of
/// the scene's width from its edge, and on which side).
const _places = [(0.0, false), (0.0, true), (0.15, false), (0.15, true)];

/// The poops by the creature, each a button that cleans it. A poop being cleaned spins away and is
/// no longer a button.
class Poops extends StatelessWidget {
  const Poops({super.key, required this.poops, required this.onClean});

  final List<({String id, int slot, bool leaving})> poops;
  final void Function(String id, int slot) onClean;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final width = math.max(44.0, box.maxWidth * 0.15);
      final height = width * 86 / 60;
      return Stack(
        clipBehavior: Clip.none,
        children: [
          for (final (:id, :slot, :leaving) in poops)
            Positioned(
              key: ValueKey(id),
              bottom: box.maxHeight * 0.09 - height * 26 / 86,
              left: _places[slot].$2 ? null : box.maxWidth * _places[slot].$1,
              right: _places[slot].$2 ? box.maxWidth * _places[slot].$1 : null,
              width: width,
              height: height,
              child: leaving
                  ? const ExcludeSemantics(child: _Poop(leaving: true))
                  : Semantics(
                      button: true,
                      label: 'Nettoyer le caca',
                      excludeSemantics: true,
                      onTap: () => onClean(id, slot),
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => onClean(id, slot),
                        child: const _Poop(leaving: false),
                      ),
                    ),
            ),
        ],
      );
    },
  );
}

/// A little poop, no face, with its stink lines; leaving, it spins away with sparkles.
class _Poop extends StatefulWidget {
  const _Poop({required this.leaving});
  final bool leaving;

  @override
  State<_Poop> createState() => _PoopState();
}

class _PoopState extends State<_Poop> with TickerProviderStateMixin {
  late final _stinking = AnimationController(vsync: this, duration: _stinkPeriod);
  // With reduced motion a cleaned poop only fades, at its own pace.
  late final _leaving = AnimationController(
    vsync: this,
    duration: _spin,
    animationBehavior: AnimationBehavior.preserve,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _stinking.stop();
    } else if (!widget.leaving && !_stinking.isAnimating) {
      _stinking.repeat();
    }
    if (widget.leaving && !_leaving.isAnimating && _leaving.value == 0) _leaving.forward();
  }

  @override
  void dispose() {
    _stinking.dispose();
    _leaving.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CustomPaint(
    painter: _PoopPainter(
      stinking: _stinking,
      leaving: widget.leaving ? _leaving : null,
      reducedMotion: MediaQuery.disableAnimationsOf(context),
    ),
  );
}

class _PoopPainter extends CustomPainter {
  _PoopPainter({required this.stinking, required this.leaving, required this.reducedMotion})
    : super(repaint: Listenable.merge([stinking, leaving]));

  final Animation<double> stinking;
  final Animation<double>? leaving;
  final bool reducedMotion;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..scale(size.width / 60)
      ..translate(0, 30);
    final out = leaving?.value;
    if (out == null) {
      // The stink lines rise and fade, again and again; still with reduced motion.
      final wave = reducedMotion ? 0.5 : (1 - math.cos(stinking.value * 2 * math.pi)) / 2;
      canvas
        ..save()
        ..translate(0, 4 - 7 * wave);
      canvas.drawPath(
        _stink,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.2
          ..strokeCap = StrokeCap.round
          ..color = _stinkColor.withValues(alpha: 0.25 + 0.55 * wave),
      );
      canvas.restore();
    }
    final t = Curves.easeIn.transform(out ?? 0);
    final opacity = 1 - t;
    canvas
      ..save()
      ..translate(30, 30);
    if (!reducedMotion) {
      canvas
        ..rotate(220 * t * math.pi / 180)
        ..scale(1 - t);
    }
    canvas.translate(-30, -30);
    Paint fill(Color color, [double alpha = 1]) =>
        Paint()..color = color.withValues(alpha: alpha * opacity);
    canvas
      ..drawOval(
        Rect.fromCenter(center: const Offset(30, 52), width: 44, height: 7),
        fill(_shadow, 0.2),
      )
      ..drawPath(_poop, fill(_poopBody))
      ..drawPath(
        _poop,
        fill(_poopDark)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.4
          ..strokeJoin = StrokeJoin.round,
      )
      ..drawPath(
        _poopLines,
        fill(_poopDark, 0.55)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..strokeCap = StrokeCap.round,
      )
      ..save()
      ..translate(36, 18)
      ..rotate(-25 * math.pi / 180)
      ..drawOval(Rect.fromCenter(center: Offset.zero, width: 6, height: 3.6), fill(_white, 0.45))
      ..restore()
      ..restore();
    if (out == null || reducedMotion) return;
    // Sparkles fly out all around as it goes.
    final s = Curves.easeOut.transform(out);
    final rise = s < 0.7 ? 30 * s / 0.7 : 30 + 6 * (s - 0.7) / 0.3;
    final scale = s < 0.7 ? 0.2 + 0.8 * s / 0.7 : 1 - 0.6 * (s - 0.7) / 0.3;
    final shown = s < 0.7 ? 1.0 : 1 - (s - 0.7) / 0.3;
    for (var angle = 0; angle < 360; angle += 60) {
      canvas
        ..save()
        ..translate(30, 30)
        ..rotate(angle * math.pi / 180)
        ..translate(0, -rise)
        ..scale(scale)
        ..drawPath(_spark, Paint()..color = _star.withValues(alpha: shown))
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_PoopPainter oldDelegate) =>
      oldDelegate.leaving != leaving || oldDelegate.reducedMotion != reducedMotion;
}

const _white = Color(0xFFFFFFFF);

/// The points of a care, rising over the creature: « +1 ». Hidden from VoiceOver, which reads them
/// in the care's message. With reduced motion, they only fade.
class CarePoints extends StatefulWidget {
  const CarePoints({super.key, required this.points});
  final int points;

  @override
  State<CarePoints> createState() => _CarePointsState();
}

class _CarePointsState extends State<CarePoints> with SingleTickerProviderStateMixin {
  // With reduced motion the points only fade, at their own pace.
  late final _rise = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
    animationBehavior: AnimationBehavior.preserve,
  )..forward();

  @override
  void dispose() {
    _rise.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    return ExcludeSemantics(
      child: IgnorePointer(
        child: AnimatedBuilder(
          animation: _rise,
          builder: (context, child) {
            final t = _rise.value;
            return Opacity(
              opacity: t < 0.15 ? t / 0.15 : (t > 0.7 ? (1 - t) / 0.3 : 1),
              child: Transform.translate(
                offset: Offset(0, still ? 0 : -48 * Curves.easeOut.transform(t)),
                child: child,
              ),
            );
          },
          child: Text(
            '+${widget.points}',
            key: const Key('care-points'),
            style: TextStyle(
              fontSize: 30,
              fontWeight: FontWeight.w800,
              color: EcloTones.of(context).foreground,
            ),
          ),
        ),
      ),
    );
  }
}

/// The night sky above a sleeping creature: a moon and twinkling stars. Still with reduced motion.
class NightSky extends StatefulWidget {
  const NightSky({super.key});

  @override
  State<NightSky> createState() => _NightSkyState();
}

class _NightSkyState extends State<NightSky> with SingleTickerProviderStateMixin {
  late final _twinkle = AnimationController(vsync: this, duration: const Duration(seconds: 3));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _twinkle.stop();
    } else if (!_twinkle.isAnimating) {
      _twinkle.repeat();
    }
  }

  @override
  void dispose() {
    _twinkle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: IgnorePointer(child: CustomPaint(painter: _SkyPainter(_twinkle))),
  );
}

const _stars = [(8, 10), (22, 24), (36, 6), (58, 14), (70, 30), (14, 42), (90, 40), (48, 34)];
final _skyMoon = svgPath(
  'M86,6 C81,7 78,11 78,15.5 C78,20 82,24 86.5,24 C89,24 91,23 92.5,21.5 C87.5,21.5 84,17.5 84,13 '
  'C84,10 85,7.5 86,6Z',
);

class _SkyPainter extends CustomPainter {
  _SkyPainter(this.twinkle) : super(repaint: twinkle);
  final Animation<double> twinkle;

  @override
  void paint(Canvas canvas, Size size) {
    // A 100 × 60 sky stretched over the top of the scene: the stars spread out, the moon and the
    // stars keep their round shape.
    final sx = size.width / 100, sy = size.height / 60;
    final unit = math.min(sx, sy);
    canvas
      ..save()
      ..translate(85 * sx, 15 * sy)
      ..scale(unit)
      ..translate(-85, -15)
      ..drawPath(_skyMoon, Paint()..color = _star)
      ..restore();
    for (final (index, (x, y)) in _stars.indexed) {
      final phase = (twinkle.value + index / _stars.length) % 1;
      final glow = 0.35 + 0.65 * (1 - math.cos(phase * 2 * math.pi)) / 2;
      canvas.drawCircle(
        Offset(x * sx, y * sy),
        (index.isEven ? 1.1 : 0.8) * unit,
        Paint()..color = _star.withValues(alpha: glow),
      );
    }
  }

  @override
  bool shouldRepaint(_SkyPainter oldDelegate) => false;
}

/// The little moon of a creature asleep, on its card on the home screen.
class SleepingMark extends StatelessWidget {
  const SleepingMark({super.key});

  @override
  Widget build(BuildContext context) => SizedBox.square(
    key: const Key('asleep'),
    dimension: 24,
    child: CustomPaint(painter: _IconPainter(_Icon.moon, EcloTones.of(context).foreground)),
  );
}

/// The little poop of a card: a reminder, never a reproach.
class PoopMark extends StatelessWidget {
  const PoopMark({super.key});

  @override
  Widget build(BuildContext context) => const SizedBox.square(
    key: Key('poop-waiting'),
    dimension: 24,
    child: CustomPaint(painter: _PoopMarkPainter()),
  );
}

class _PoopMarkPainter extends CustomPainter {
  const _PoopMarkPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..scale(size.width / 60)
      ..translate(0, 2)
      ..drawPath(_poop, Paint()..color = _poopBody)
      ..drawPath(
        _poop,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3
          ..strokeJoin = StrokeJoin.round
          ..color = _poopDark,
      );
  }

  @override
  bool shouldRepaint(_PoopMarkPainter oldDelegate) => false;
}
