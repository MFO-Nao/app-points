import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../config/game.dart';
import '../../config/game.dart' as game show accessories;
import 'creature_drawing.dart';
import 'drawing.dart' show ink, white;
import 'food.dart';
import 'marks.dart';
import 'outfit.dart' show Head;
import 'motion.dart';
import 'svg_path.dart';

/// The white sticker outline around the creature, in frame units (ADR 0036).
const _stickerWidth = 4.0;
const _ground = Color(0xFF888780);
const _heartColor = Color(0xFFD85A30);
const _zColor = Color(0xFFEEF0FF);

/// How far down the head the mouth opens for a meal.
const _mouthDrop = 0.65;
final _heartPath = svgPath('M0 3 C0 -2 -7 -2 -7 3 C-7 7 0 10 0 13 C0 10 7 7 7 3 C7 -2 0 -2 0 3Z');

/// One clock for the movements at rest: a whole number of breaths and blinks.
const _restCycle = Duration(seconds: 12);

/// What VoiceOver reads for a creature, with what it wears. Until it hatches, only the kind of egg
/// is told, never the species (ADR 0017).
String creatureLabel(
  Species species,
  Stage stage,
  Palette palette, {
  bool cracked = false,
  List<String> accessories = const [],
}) {
  final egg = identical(stage, stages.first);
  final kind = (egg ? species.eggLabel : species.label).toLowerCase();
  final worn = [
    if (!egg)
      for (final accessory in game.accessories)
        if (accessories.contains(accessory.id)) accessory.label.toLowerCase(),
  ];
  return 'Créature ${palette.label.toLowerCase()}, stade ${stage.label.toLowerCase()}, $kind'
      '${egg && cracked ? ', œuf qui va bientôt éclore' : ''}'
      '${worn.isEmpty ? '' : ', avec ${worn.join(', ')}'}';
}

/// A child's creature, drawn for a species, at a stage and in a palette (option B of the design
/// workshop, ADR 0036). [cracked]: the egg is about to hatch (see isAboutToHatch).
///
/// It breathes and blinks at rest. When [interactive], a touch makes it jump with hearts, or the
/// egg wobble, then calls [onTouch]. Each rise of [reactions] makes it react the same way, without a
/// touch: points just given, on this phone or the other. With « Réduire les animations », it stays still: a touch only
/// gives a light tap of the phone, and the hearts fade in place.
///
/// While [asleep] (the child's first name), it lies on its belly, eyes closed, breathing slowly, and
/// little « z » rise; a touch makes it smile in its sleep, with a heart. Woken up, it stretches. Each
/// rise of [meals] brings its food to its mouth: three bites, hearts, and « Miam ! ». An egg never
/// sleeps nor eats.
class Creature extends StatefulWidget {
  const Creature({
    super.key,
    required this.species,
    required this.stage,
    required this.palette,
    this.cracked = false,
    this.interactive = false,
    this.onTouch,
    this.reactions = 0,
    this.accessories = const [],
    this.asleep,
    this.meals = 0,
  });

  final Species species;
  final Stage stage;
  final Palette palette;
  final bool cracked;
  final bool interactive;
  final VoidCallback? onTouch;
  final int reactions;

  /// The accessories it wears, by id: chosen and unlocked (see wornAccessories).
  final List<String> accessories;

  /// The child's first name while the creature sleeps; null when it is awake.
  final String? asleep;
  final int meals;

  @override
  State<Creature> createState() => _CreatureState();
}

class _CreatureState extends State<Creature> with TickerProviderStateMixin {
  late final _rest = AnimationController(vsync: this, duration: _restCycle);
  late final _reaction = AnimationController(vsync: this);
  // With reduced motion the meal only fades, at its own pace: it keeps its duration.
  late final _meal = AnimationController(
    vsync: this,
    duration: mealDuration,
    animationBehavior: AnimationBehavior.preserve,
  );
  var _waking = false;
  Timer? _mealHearts;
  final _flights = <HeartFlight>[];
  final _random = math.Random();
  var _reducedMotion = false;

  bool get _egg => identical(widget.stage, stages.first);
  bool get _sleeping => !_egg && widget.asleep != null;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _reducedMotion = MediaQuery.disableAnimationsOf(context);
    if (_reducedMotion) {
      _rest.value = 0;
      _reaction.value = 0;
    } else if (!_rest.isAnimating) {
      _rest.repeat();
    }
  }

  @override
  void dispose() {
    for (final flight in _flights) {
      flight.controller.dispose();
    }
    _mealHearts?.cancel();
    _rest.dispose();
    _reaction.dispose();
    _meal.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(Creature oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.reactions > oldWidget.reactions) _react();
    final wasAsleep = !identical(oldWidget.stage, stages.first) && oldWidget.asleep != null;
    if (wasAsleep && !_sleeping && !_reducedMotion) {
      _waking = true;
      _reaction
        ..duration = wakeDuration
        ..forward(from: 0).whenComplete(() => _waking = false);
    }
    if (widget.meals > oldWidget.meals) _eat();
  }

  /// The food comes to the mouth, is eaten in three bites, then hearts fly and it says « Miam ! ».
  void _eat() {
    if (_egg) return;
    _meal.forward(from: 0);
    _mealHearts?.cancel();
    _mealHearts = Timer(mealHeartsDelay, () {
      if (mounted) _addHearts();
    });
  }

  void _touch() {
    HapticFeedback.lightImpact();
    _react();
    widget.onTouch?.call();
  }

  void _react() {
    // Asleep, it does not wake: it smiles in its sleep, and a heart flies.
    if (_sleeping) return _addHearts(1);
    if (!_reducedMotion) {
      _waking = false;
      _reaction
        ..duration = _egg ? wobbleDuration : jumpDuration
        ..forward(from: 0);
    }
    if (!_egg) _addHearts();
  }

  void _addHearts([int count = heartsPerTouch]) {
    final controller = AnimationController(
      vsync: this,
      duration: heartDuration + heartStagger * (heartsPerTouch - 1),
    );
    final flight = HeartFlight(controller, [
      for (var i = 0; i < count; i++)
        Offset(110 + _random.nextDouble() * 60, 110 + _random.nextDouble() * 30),
    ]);
    controller.addStatusListener((status) {
      if (status != AnimationStatus.completed || !mounted) return;
      setState(() => _flights.remove(flight));
      controller.dispose();
    });
    setState(() => _flights.add(flight));
    controller.forward();
  }

  @override
  Widget build(BuildContext context) {
    final art = creatureArt(
      widget.species,
      widget.stage,
      widget.palette,
      cracked: widget.cracked,
      accessories: widget.accessories,
      asleep: _sleeping,
    );
    final drawing = speciesDrawings[widget.species.id];
    final painting = AspectRatio(
      aspectRatio: frameWidth / frameHeight,
      child: CustomPaint(
        painter: CreaturePainter(
          art,
          rest: _rest,
          reaction: _reaction,
          wobbles: _egg,
          waking: _waking,
          meal: _egg ? null : _meal,
          food: widget.species.food,
          head: _egg || drawing == null ? null : drawing.head(stages.indexOf(widget.stage) - 1),
          hearts: List.of(_flights),
          reducedMotion: _reducedMotion,
        ),
      ),
    );
    final label =
        '${_sleeping ? '${widget.asleep} dort. ' : ''}'
        '${creatureLabel(widget.species, widget.stage, widget.palette, cracked: widget.cracked, accessories: widget.accessories)}';
    if (!widget.interactive) {
      return Semantics(image: true, label: label, excludeSemantics: true, child: painting);
    }
    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      onTap: _touch,
      child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: _touch, child: painting),
    );
  }
}

/// The hearts of one touch, flying from [starts] one after the other, in frame units.
class HeartFlight {
  HeartFlight(this.controller, this.starts);
  final AnimationController controller;
  final List<Offset> starts;
}

class CreaturePainter extends CustomPainter {
  CreaturePainter(
    this.art, {
    this.rest,
    this.reaction,
    this.wobbles = false,
    this.waking = false,
    this.meal,
    this.food,
    this.head,
    this.hearts = const [],
    this.reducedMotion = false,
  }) : super(
         repaint: Listenable.merge([rest, reaction, meal, for (final h in hearts) h.controller]),
       );

  final CreatureArt art;

  /// The clock of the movements at rest, over [_restCycle].
  final Animation<double>? rest;

  /// The reaction to a touch: a jump, or a wobble when [wobbles].
  final Animation<double>? reaction;
  final bool wobbles;

  /// The reaction is the stretch of a creature woken up.
  final bool waking;

  /// The clock of a meal, over mealDuration, the [food] eaten (an id) at the mouth of [head].
  final Animation<double>? meal;
  final String? food;
  final Head? head;
  final List<HeartFlight> hearts;
  final bool reducedMotion;

  @override
  void paint(Canvas canvas, Size size) {
    final fit = math.min(size.width / frameWidth, size.height / frameHeight);
    canvas
      ..save()
      ..translate((size.width - frameWidth * fit) / 2, (size.height - frameHeight * fit) / 2)
      ..scale(fit);
    // Lying down, the creature draws its own long shadow.
    if (!art.asleep) {
      canvas.drawOval(
        Rect.fromCenter(
          center: const Offset(frameWidth / 2, groundY + 1),
          width: (52 * art.scale).roundToDouble() * 2,
          height: 12,
        ),
        Paint()..color = _ground.withValues(alpha: 0.2),
      );
    }
    canvas
      ..save()
      ..translate(frameWidth / 2 - art.shiftX, groundY)
      ..scale(art.scale);
    // Every movement pivots on the feet, the drawing's origin.
    final touched = reaction?.value ?? 0;
    if (touched > 0 && touched < 1) {
      if (wobbles) {
        canvas.rotate(wobble(touched) * math.pi / 180);
      } else if (waking) {
        _pose(canvas, wake(touched));
      } else {
        _pose(canvas, jump(touched));
      }
    }
    final clock = rest?.value ?? 0;
    final cycle = _restCycle.inMilliseconds;
    final period = art.asleep ? sleepBreathPeriod : breathPeriod;
    canvas.save();
    _pose(canvas, breath(clock * cycle / period.inMilliseconds % 1));
    final eyes = blink(clock * cycle / blinkPeriod.inMilliseconds % 1);
    paintSticker(canvas, art.marks, _stickerWidth / art.scale, const Color(0xFFFFFFFF));
    paintMarks(canvas, art.marks, blink: art.asleep ? 1 : eyes);
    canvas.restore();
    if (art.zzz case final zzz?) _paintZzz(canvas, zzz, clock * cycle);
    _paintMeal(canvas);
    canvas.restore();
    _paintMiam(canvas);
    _paintHearts(canvas);
    canvas.restore();
  }

  /// The « z » rising and fading above the head of a sleeping creature.
  void _paintZzz(Canvas canvas, Offset from, double ms) {
    for (final (index, (x, y, size)) in const [
      (0.0, 0.0, 13.0),
      (11.0, -13.0, 17.0),
      (25.0, -29.0, 23.0),
    ].indexed) {
      final t = (ms / zPeriod.inMilliseconds - zDelays[index] / 2.4) % 1;
      final (:dx, :dy, :opacity) = z(t, reducedMotion: reducedMotion);
      final text = TextPainter(
        text: TextSpan(
          text: 'z',
          style: TextStyle(
            fontSize: size,
            fontWeight: FontWeight.w800,
            color: _zColor.withValues(alpha: opacity),
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      text.paint(canvas, from + Offset(x + dx, y + dy - size));
      text.dispose();
    }
  }

  /// The mouth at which a meal is eaten.
  Offset? get _mouth => switch (head) {
    final h? => Offset(h.cx, h.cy + h.ry * _mouthDrop),
    null => null,
  };

  /// A meal at the mouth: the mouth opening with each bite, the food shrinking, crumbs falling.
  void _paintMeal(Canvas canvas) {
    final t = meal?.value ?? 0;
    final mouth = _mouth;
    final drawing = foodDrawings[food];
    if (t <= 0 || t >= 1 || mouth == null || drawing == null) return;
    final open = chew(t, reducedMotion: reducedMotion);
    if (open > 0) {
      canvas.drawOval(
        Rect.fromCenter(center: mouth.translate(0, 5 * open / 2), width: 12, height: 10 * open),
        Paint()..color = ink,
      );
    }
    final (:scale, :rise, :opacity) = foodAt(t, reducedMotion: reducedMotion);
    if (opacity > 0 && scale > 0) {
      canvas
        ..save()
        ..translate(mouth.dx, mouth.dy + rise)
        ..scale(head!.rx * 0.85 / foodWidth * scale)
        ..saveLayer(null, Paint()..color = white.withValues(alpha: opacity));
      paintMarks(canvas, [drawing]);
      canvas
        ..restore()
        ..restore();
    }
    if (reducedMotion) return;
    final seconds = t * mealDuration.inMilliseconds / 1000;
    for (final (:x, :delay) in crumbs) {
      final (:fall, opacity: shown) = crumb(seconds - delay);
      if (shown <= 0) continue;
      canvas.drawCircle(
        mouth.translate(x, 10 + fall),
        2.6,
        Paint()..color = crumbColors[food]!.withValues(alpha: shown),
      );
    }
  }

  /// « Miam ! » by the head, inside the frame, once the bites are eaten.
  void _paintMiam(Canvas canvas) {
    final t = meal?.value ?? 0;
    final h = head;
    if (t <= 0 || t >= 1 || h == null) return;
    final (:scale, :opacity) = miam(t, reducedMotion: reducedMotion);
    if (opacity <= 0) return;
    const width = 70.0, height = 30.0, margin = 6.0;
    final x = math.min(
      frameWidth / 2 - art.shiftX + (h.cx + h.rx) * art.scale,
      frameWidth - width - margin,
    );
    final y = math.max(groundY + (h.cy - h.ry) * art.scale - height, margin);
    final box = RRect.fromRectAndRadius(
      const Rect.fromLTWH(0, 0, width, height),
      const Radius.circular(height / 2),
    );
    canvas
      ..save()
      ..translate(x, y + height)
      ..scale(scale)
      ..translate(0, -height)
      ..drawRRect(box, Paint()..color = white.withValues(alpha: opacity))
      ..drawRRect(
        box,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = ink.withValues(alpha: opacity),
      );
    final text = TextPainter(
      text: TextSpan(
        text: 'Miam !',
        style: TextStyle(
          fontSize: 15,
          fontWeight: FontWeight.w800,
          color: ink.withValues(alpha: opacity),
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    text.paint(canvas, Offset((width - text.width) / 2, (height - text.height) / 2));
    text.dispose();
    canvas.restore();
  }

  static void _pose(Canvas canvas, Pose pose) => canvas
    ..translate(0, -pose.lift)
    ..scale(pose.scaleX, pose.scaleY);

  void _paintHearts(Canvas canvas) {
    final total = heartDuration + heartStagger * (heartsPerTouch - 1);
    for (final flight in hearts) {
      final elapsed = flight.controller.value * total.inMilliseconds;
      for (final (index, start) in flight.starts.indexed) {
        final t = (elapsed - index * heartStagger.inMilliseconds) / heartDuration.inMilliseconds;
        if (t <= 0 || t >= 1) continue;
        final (:rise, :opacity) = heart(t, reducedMotion: reducedMotion);
        canvas
          ..save()
          ..translate(start.dx, start.dy - rise)
          ..drawPath(_heartPath, Paint()..color = _heartColor.withValues(alpha: opacity))
          ..restore();
      }
    }
  }

  @override
  bool shouldRepaint(CreaturePainter oldDelegate) =>
      !identical(oldDelegate.art, art) ||
      oldDelegate.wobbles != wobbles ||
      oldDelegate.waking != waking ||
      oldDelegate.food != food ||
      oldDelegate.head != head ||
      oldDelegate.meal != meal ||
      oldDelegate.reducedMotion != reducedMotion ||
      !listEquals(oldDelegate.hearts, hearts) ||
      oldDelegate.rest != rest ||
      oldDelegate.reaction != reaction;
}
