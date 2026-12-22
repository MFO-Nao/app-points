import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../components/creature/svg_path.dart';
import '../../components/routine/routine_icon.dart';
import '../../components/ui/message_text.dart';
import '../../config/theme.dart';
import '../../data/routines_repository.dart';
import '../../domain/points_text.dart';
import '../../domain/routine.dart';
import 'child_routines.dart' show routineFinishDuration;

/// Where each star of a finished routine flies: from the card's centre to (x, y), turning [turn]
/// degrees, after [delay] milliseconds (routine-card.module.css).
const _stars = [
  (x: -120.0, y: -70.0, turn: -80.0, delay: 0),
  (x: -70.0, y: -120.0, turn: 60.0, delay: 60),
  (x: 0.0, y: -140.0, turn: -40.0, delay: 20),
  (x: 70.0, y: -120.0, turn: 90.0, delay: 80),
  (x: 120.0, y: -70.0, turn: -60.0, delay: 40),
  (x: -130.0, y: 10.0, turn: 50.0, delay: 100),
  (x: 130.0, y: 10.0, turn: -90.0, delay: 120),
  (x: -60.0, y: 60.0, turn: 70.0, delay: 140),
  (x: 60.0, y: 60.0, turn: -70.0, delay: 90),
];
const _starsDuration = 900;
const _starColor = Color(0xFFF2B33D);
final _star = svgPath('M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z');

/// One dot per gesture, the ticked ones dark.
class _Dots extends StatelessWidget {
  const _Dots({required this.done, required this.total, required this.size});
  final int done;
  final int total;
  final double size;

  @override
  Widget build(BuildContext context) {
    final ink = EcloTones.of(context).foreground;
    return ExcludeSemantics(
      child: Wrap(
        spacing: 4,
        children: [
          for (var index = 0; index < total; index++)
            SizedBox.square(
              dimension: size,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: index < done ? ink : ink.withValues(alpha: 0.2),
                  shape: BoxShape.circle,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// The routine's picture on a white tile.
class _Tile extends StatelessWidget {
  const _Tile({required this.icon, required this.size});
  final String icon;
  final double size;

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: size,
    child: DecoratedBox(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.all(Radius.circular(12)),
      ),
      child: Center(
        child: RoutineIcon(icon: icon, size: size * 0.7),
      ),
    ),
  );
}

/// A routine going on, unfolded in « Maintenant » (US-45, 46): its picture, name, points and end,
/// a box per gesture, and its progress. Once finished, it says « Bravo » until its end; just
/// finished, stars fly and its points rise.
class RoutineCard extends StatefulWidget {
  const RoutineCard({
    super.key,
    required this.routine,
    required this.firstName,
    required this.ticked,
    required this.onToggle,
    required this.finishing,
    this.error,
  });

  final Routine routine;
  final String firstName;
  final List<int> ticked;
  final ValueChanged<int> onToggle;

  /// The routine was just finished here: its stars fly.
  final bool finishing;
  final String? error;

  @override
  State<RoutineCard> createState() => _RoutineCardState();
}

class _RoutineCardState extends State<RoutineCard> with SingleTickerProviderStateMixin {
  // Kept at its pace with reduced motion: the points still fade in and out.
  late final _finish = AnimationController(
    vsync: this,
    duration: routineFinishDuration,
    animationBehavior: AnimationBehavior.preserve,
  );

  @override
  void initState() {
    super.initState();
    if (widget.finishing) _finish.forward();
  }

  @override
  void didUpdateWidget(RoutineCard old) {
    super.didUpdateWidget(old);
    if (widget.finishing && !old.finishing) _finish.forward(from: 0);
  }

  @override
  void dispose() {
    _finish.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final tones = EcloTones.of(context);
    final routine = widget.routine;
    final done = widget.ticked.length;
    final total = routine.tasks.length;
    final finished = done == total;
    final faded = tones.foreground.withValues(alpha: 0.7);
    return Semantics(
      container: true,
      label: routine.name,
      explicitChildNodes: true,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              color: tones.surface,
              borderRadius: const BorderRadius.all(Radius.circular(24)),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      _Tile(icon: routine.icon, size: 44),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Semantics(
                          header: true,
                          child: Text(
                            routine.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      DecoratedBox(
                        decoration: BoxDecoration(
                          color: tones.foreground,
                          borderRadius: const BorderRadius.all(Radius.circular(999)),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
                          child: Text(
                            pointsText(routine.points),
                            style: text.bodyMedium?.copyWith(
                              fontWeight: FontWeight.w700,
                              color: tones.background,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    untilText(routine.endsMinutes),
                    style: text.bodyMedium?.copyWith(color: faded),
                  ),
                  const SizedBox(height: 4),
                  for (final (index, task) in routine.tasks.indexed)
                    _task(context, index, task, widget.ticked.contains(index), finished),
                  const SizedBox(height: 4),
                  if (finished)
                    Text(
                      finishedText(widget.firstName, routine.name, routine.points),
                      key: const Key('routine-finished'),
                      textAlign: TextAlign.center,
                      style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w800),
                    )
                  else
                    Row(
                      children: [
                        _Dots(done: done, total: total, size: 10),
                        const SizedBox(width: 8),
                        Text(doneText(done, total), style: text.bodyMedium?.copyWith(color: faded)),
                      ],
                    ),
                  if (widget.error case final error?) ...[
                    const SizedBox(height: 4),
                    ErrorText(error),
                  ],
                ],
              ),
            ),
          ),
          if (widget.finishing) ...[
            // Said once, as the stars fly.
            Semantics(
              liveRegion: true,
              label: 'Routine terminée ! ${pointsText(routine.points)} pour toi.',
              child: const SizedBox.shrink(),
            ),
            Positioned.fill(child: IgnorePointer(child: _celebration(context))),
          ],
        ],
      ),
    );
  }

  Widget _task(BuildContext context, int index, String task, bool checked, bool finished) {
    final text = Theme.of(context).textTheme;
    final tones = EcloTones.of(context);
    void toggle() => widget.onToggle(index);
    return Semantics(
      checked: checked,
      label: task,
      excludeSemantics: true,
      // Finished, a routine keeps its boxes ticked.
      onTap: finished ? null : toggle,
      child: InkWell(
        key: Key('routine-task-$index'),
        borderRadius: const BorderRadius.all(Radius.circular(16)),
        onTap: finished ? null : toggle,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Row(
            children: [
              Checkbox(
                value: checked,
                onChanged: finished ? null : (_) => toggle(),
                activeColor: tones.foreground,
                checkColor: tones.background,
              ),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  task,
                  style: checked
                      ? text.bodyLarge?.copyWith(
                          color: tones.foreground.withValues(alpha: 0.6),
                          decoration: TextDecoration.lineThrough,
                        )
                      : text.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Stars burst from the card while its points rise; with reduced motion, the points only fade.
  Widget _celebration(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    final length = routineFinishDuration.inMilliseconds;
    return ExcludeSemantics(
      child: AnimatedBuilder(
        animation: _finish,
        builder: (context, _) {
          final t = _finish.value;
          final ms = t * length;
          return Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              if (!still)
                for (final star in _stars)
                  if (ms >= star.delay && ms - star.delay < _starsDuration)
                    _flyingStar(star, (ms - star.delay) / _starsDuration),
              _plus(t, still),
            ],
          );
        },
      ),
    );
  }

  Widget _flyingStar(({double x, double y, double turn, int delay}) star, double t) {
    final move = Curves.easeOut.transform(t);
    return Opacity(
      opacity: t < 0.7 ? 1 : (1 - t) / 0.3,
      child: Transform.translate(
        offset: Offset(star.x * move, star.y * move),
        child: Transform.rotate(
          angle: star.turn * move * math.pi / 180,
          child: Transform.scale(
            scale: 0.4 + 0.6 * move,
            child: const CustomPaint(size: Size.square(24), painter: _StarPainter()),
          ),
        ),
      ),
    );
  }

  Widget _plus(double t, bool still) {
    // 0 → −12 px at 1.15× in the first fifth, then up to −72 px, fading at the end.
    final up = t < 0.2 ? -12 * t / 0.2 : -12 - 60 * Curves.easeIn.transform((t - 0.2) / 0.8);
    final scale = t < 0.2 ? 1 + 0.15 * t / 0.2 : 1.15;
    final opacity = t < 0.1 ? t / 0.1 : (t > 0.7 ? (1 - t) / 0.3 : 1.0);
    return Opacity(
      opacity: opacity.clamp(0, 1),
      child: Transform.translate(
        offset: Offset(0, still ? 0 : up),
        child: Transform.scale(
          scale: still ? 1 : scale,
          child: Text(
            '+${widget.routine.points}',
            key: const Key('routine-plus'),
            style: Theme.of(context).textTheme.headlineSmall
                ?.copyWith(fontWeight: FontWeight.w800, color: EcloTones.of(context).foreground),
          ),
        ),
      ),
    );
  }
}

class _StarPainter extends CustomPainter {
  const _StarPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    canvas.drawPath(_star, Paint()..color = _starColor);
  }

  @override
  bool shouldRepaint(_StarPainter old) => false;
}

/// A routine folded in « Maintenant » (US-50): its picture, name, end, progress and a dot per
/// gesture. A touch unfolds it; VoiceOver reads it with its progress, folded.
class RoutineLine extends StatelessWidget {
  const RoutineLine({
    super.key,
    required this.routine,
    required this.ticked,
    required this.onUnfold,
    this.error,
  });

  final Routine routine;
  final List<int> ticked;
  final VoidCallback onUnfold;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final tones = EcloTones.of(context);
    final done = ticked.length;
    final total = routine.tasks.length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          button: true,
          label: '${routine.name}, ${doneText(done, total)}, replié',
          excludeSemantics: true,
          onTap: onUnfold,
          child: Material(
            color: tones.surface,
            borderRadius: BorderRadius.circular(24),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: onUnfold,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 56),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  child: Row(
                    children: [
                      _Tile(icon: routine.icon, size: 40),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              routine.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w800),
                            ),
                            Text(
                              untilText(routine.endsMinutes),
                              style: text.bodyMedium?.copyWith(
                                color: tones.foreground.withValues(alpha: 0.7),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            '$done/$total',
                            style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 4),
                          _Dots(done: done, total: total, size: 8),
                        ],
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '›',
                        style: text.titleLarge?.copyWith(
                          fontWeight: FontWeight.w800,
                          color: tones.foreground.withValues(alpha: 0.5),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
        if (error case final error?) ...[const SizedBox(height: 4), ErrorText(error)],
      ],
    );
  }
}
