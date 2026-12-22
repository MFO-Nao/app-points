import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';
import '../../data/missions_repository.dart';
import '../../domain/mission.dart';
import '../../domain/points_text.dart';
import 'child_missions.dart' show burstDuration;

/// Thickness of the ring of time.
const _ring = 4.0;

/// Rounded corners of the bubble: the ring follows them.
const _radius = 28.0;

/// The creature thinks of a mission, compact at the top of its scene (ADR 0033): what to do, the
/// points it promises and the time left, with a ring around the bubble that empties as time goes
/// by. Once the time is over, the bubble deflates gently and says so. When the mission is done, it
/// bursts into confetti; with « Réduire les animations », it only fades. Its buttons are in the
/// first card of « Maintenant ».
class MissionBubble extends StatefulWidget {
  const MissionBubble({
    super.key,
    required this.mission,
    required this.now,
    required this.color,
    required this.bursting,
  });

  final Mission mission;
  final DateTime now;

  /// The creature's colour, for the ring of time and some confetti.
  final Color color;
  final bool bursting;

  @override
  State<MissionBubble> createState() => _MissionBubbleState();
}

class _MissionBubbleState extends State<MissionBubble> with SingleTickerProviderStateMixin {
  late final _burst = AnimationController(vsync: this, duration: burstDuration);

  @override
  void initState() {
    super.initState();
    if (widget.bursting) _burst.forward();
  }

  @override
  void didUpdateWidget(MissionBubble oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.bursting && !oldWidget.bursting) _burst.forward(from: 0);
  }

  @override
  void dispose() {
    _burst.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final reduced = MediaQuery.disableAnimationsOf(context);
    final mission = widget.mission;
    // While it bursts, a mission just done keeps telling its time, as it was.
    final expired = !widget.bursting && missionStatus(mission, widget.now) == MissionStatus.expired;
    final ratio = remainingRatio(mission, widget.now);
    final remaining = expired ? 'Le temps est passé' : remainingText(mission.endsAt, widget.now);
    final bubble = CustomPaint(
      foregroundPainter: _RingPainter(
        ratio: ratio,
        color: widget.color,
        track: EcloTones.of(context).foreground.withValues(alpha: 0.1),
      ),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: EcloTones.of(context).surface,
          borderRadius: BorderRadius.all(Radius.circular(_radius)),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                mission.title,
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800, height: 1.15),
              ),
              const SizedBox(height: 2),
              Text(
                '${pointsText(mission.points)} · $remaining',
                key: const Key('mission-remaining'),
                textAlign: TextAlign.center,
                style: text.bodyMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                  color: EcloTones.of(context).foreground.withValues(alpha: 0.7),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    return Semantics(
      container: true,
      label: 'Mission',
      value: '${mission.title}, ${pointsText(mission.points)}, $remaining',
      excludeSemantics: true,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          // Over, it deflates gently; done, it bursts (or only fades, animations reduced).
          AnimatedBuilder(
            animation: _burst,
            builder: (context, child) {
              final t = Curves.easeOut.transform(_burst.value);
              return Opacity(
                opacity: expired ? 0.75 : 1 - t,
                child: Transform.scale(
                  scale: expired ? 0.94 : (reduced ? 1 : 1 + 0.25 * t),
                  child: child,
                ),
              );
            },
            child: bubble,
          ),
          if (widget.bursting && !reduced)
            Positioned.fill(
              child: IgnorePointer(
                child: CustomPaint(
                  key: const Key('mission-confetti'),
                  painter: _ConfettiPainter(_burst, widget.color),
                ),
              ),
            ),
          if (widget.bursting)
            Semantics(
              liveRegion: true,
              label: 'Mission accomplie ! ${pointsText(mission.points)} pour toi.',
              child: const SizedBox.shrink(),
            ),
        ],
      ),
    );
  }
}

/// The ring of time: a faint track, and the share of time left in the creature's colour.
class _RingPainter extends CustomPainter {
  _RingPainter({required this.ratio, required this.color, required this.track});
  final double ratio;
  final Color color;

  /// The faint track under the time left.
  final Color track;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = (Offset.zero & size).deflate(_ring / 2);
    final shape = RRect.fromRectAndRadius(rect, const Radius.circular(_radius - _ring / 2));
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = _ring;
    canvas.drawRRect(shape, line..color = track);
    // Over, the ring is empty: a round cap would still draw a dot.
    if (ratio <= 0) return;
    final path = Path()..addRRect(shape);
    for (final metric in path.computeMetrics()) {
      canvas.drawPath(
        metric.extractPath(0, metric.length * ratio),
        line
          ..color = color
          ..strokeCap = StrokeCap.round,
      );
    }
  }

  @override
  bool shouldRepaint(_RingPainter oldDelegate) =>
      oldDelegate.ratio != ratio || oldDelegate.color != color || oldDelegate.track != track;
}

/// Confetti flying out of the bubble: where each lands, how much it turns, and when it leaves.
final _confetti = [
  for (var index = 0; index < 16; index++)
    (
      angle: index / 16 * 2 * math.pi,
      distance: 90.0 + (index % 3) * 35,
      turn: (index.isOdd ? 1 : -1) * (180 + index * 25) * math.pi / 180,
      delay: (index % 4) * 0.05,
    ),
];

const _confettiColors = [EcloColors.star, EcloColors.egg, EcloColors.danger];

class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.progress, this.color) : super(repaint: progress);
  final Animation<double> progress;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    for (final (index, piece) in _confetti.indexed) {
      final t = ((progress.value - piece.delay) / (1 - piece.delay)).clamp(0.0, 1.0);
      if (t <= 0 || t >= 1) continue;
      final moved = Curves.easeOut.transform(t);
      final offset = Offset(
        math.cos(piece.angle) * piece.distance * 1.4 * moved,
        math.sin(piece.angle) * piece.distance * moved,
      );
      canvas
        ..save()
        ..translate(center.dx + offset.dx, center.dy + offset.dy)
        ..rotate(piece.turn * moved);
      canvas.drawRRect(
        RRect.fromRectAndRadius(const Rect.fromLTWH(-4, -6, 8, 12), const Radius.circular(2)),
        Paint()
          ..color = (index % 3 == 0 ? color : _confettiColors[index % 3]).withValues(
            alpha: 1 - t * t,
          ),
      );
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter oldDelegate) => oldDelegate.color != color;
}
