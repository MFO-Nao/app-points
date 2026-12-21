import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../config/game.dart';
import '../../config/game.dart' as game show accessories;
import 'creature_drawing.dart';
import 'marks.dart';
import 'motion.dart';
import 'svg_path.dart';

/// The white sticker outline around the creature, in frame units (ADR 0036).
const _stickerWidth = 4.0;
const _ground = Color(0xFF888780);
const _heartColor = Color(0xFFD85A30);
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

  @override
  State<Creature> createState() => _CreatureState();
}

class _CreatureState extends State<Creature> with TickerProviderStateMixin {
  late final _rest = AnimationController(vsync: this, duration: _restCycle);
  late final _reaction = AnimationController(vsync: this);
  final _flights = <HeartFlight>[];
  final _random = math.Random();
  var _reducedMotion = false;

  bool get _egg => identical(widget.stage, stages.first);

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
    _rest.dispose();
    _reaction.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(Creature oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.reactions > oldWidget.reactions) _react();
  }

  void _touch() {
    HapticFeedback.lightImpact();
    _react();
    widget.onTouch?.call();
  }

  void _react() {
    if (!_reducedMotion) {
      _reaction
        ..duration = _egg ? wobbleDuration : jumpDuration
        ..forward(from: 0);
    }
    if (!_egg) _addHearts();
  }

  void _addHearts() {
    final controller = AnimationController(
      vsync: this,
      duration: heartDuration + heartStagger * (heartsPerTouch - 1),
    );
    final flight = HeartFlight(controller, [
      for (var i = 0; i < heartsPerTouch; i++)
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
    );
    final painting = AspectRatio(
      aspectRatio: frameWidth / frameHeight,
      child: CustomPaint(
        painter: CreaturePainter(
          art,
          rest: _rest,
          reaction: _reaction,
          wobbles: _egg,
          hearts: List.of(_flights),
          reducedMotion: _reducedMotion,
        ),
      ),
    );
    final label = creatureLabel(
      widget.species,
      widget.stage,
      widget.palette,
      cracked: widget.cracked,
      accessories: widget.accessories,
    );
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
    this.hearts = const [],
    this.reducedMotion = false,
  }) : super(repaint: Listenable.merge([rest, reaction, for (final h in hearts) h.controller]));

  final CreatureArt art;

  /// The clock of the movements at rest, over [_restCycle].
  final Animation<double>? rest;

  /// The reaction to a touch: a jump, or a wobble when [wobbles].
  final Animation<double>? reaction;
  final bool wobbles;
  final List<HeartFlight> hearts;
  final bool reducedMotion;

  @override
  void paint(Canvas canvas, Size size) {
    final fit = math.min(size.width / frameWidth, size.height / frameHeight);
    canvas
      ..save()
      ..translate((size.width - frameWidth * fit) / 2, (size.height - frameHeight * fit) / 2)
      ..scale(fit)
      ..drawOval(
        Rect.fromCenter(
          center: const Offset(frameWidth / 2, groundY + 1),
          width: (52 * art.scale).roundToDouble() * 2,
          height: 12,
        ),
        Paint()..color = _ground.withValues(alpha: 0.2),
      )
      ..save()
      ..translate(frameWidth / 2 - art.shiftX, groundY)
      ..scale(art.scale);
    // Every movement pivots on the feet, the drawing's origin.
    final touched = reaction?.value ?? 0;
    if (touched > 0 && touched < 1) {
      if (wobbles) {
        canvas.rotate(wobble(touched) * math.pi / 180);
      } else {
        _pose(canvas, jump(touched));
      }
    }
    final clock = rest?.value ?? 0;
    final cycle = _restCycle.inMilliseconds;
    _pose(canvas, breath(clock * cycle / breathPeriod.inMilliseconds % 1));
    final eyes = blink(clock * cycle / blinkPeriod.inMilliseconds % 1);
    paintSticker(canvas, art.marks, _stickerWidth / art.scale, const Color(0xFFFFFFFF));
    paintMarks(canvas, art.marks, blink: eyes);
    canvas.restore();
    _paintHearts(canvas);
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
      oldDelegate.reducedMotion != reducedMotion ||
      !listEquals(oldDelegate.hearts, hearts) ||
      oldDelegate.rest != rest ||
      oldDelegate.reaction != reaction;
}
