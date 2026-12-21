import 'dart:math' as math;
import 'dart:ui';

// A drawing as a list of flat marks, painted in order: fills, strokes, clipped groups and moved
// groups. The species build these from the web app's paths (ADR 0036).

sealed class Mark {
  const Mark();
}

/// A flat fill.
final class Fill extends Mark {
  const Fill(this.path, this.color, [this.opacity = 1]);
  final Path path;
  final Color color;
  final double opacity;
}

/// A line along [path], with round ends and joins.
final class Stroke extends Mark {
  const Stroke(this.path, this.color, this.width, [this.opacity = 1]);
  final Path path;
  final Color color;
  final double width;
  final double opacity;
}

/// [children], cut to the inside of [clip].
final class Clipped extends Mark {
  const Clipped(this.clip, this.children);
  final Path clip;
  final List<Mark> children;
}

/// An eye: [children] squashed vertically around [center] as it blinks.
final class Blink extends Mark {
  const Blink(this.center, this.children);
  final Offset center;
  final List<Mark> children;
}

/// One step of a group's move, applied in order as in an SVG `transform`.
sealed class Move {
  const Move();
}

final class Translate extends Move {
  const Translate(this.x, this.y);
  final double x;
  final double y;
}

final class Rotate extends Move {
  const Rotate(this.degrees);
  final double degrees;
}

final class Scale extends Move {
  const Scale(this.x, [double? y]) : y = y ?? x;
  final double x;
  final double y;
}

/// [children], moved by [moves].
final class Group extends Mark {
  const Group(this.moves, this.children);
  final List<Move> moves;
  final List<Mark> children;
}

void _apply(Canvas canvas, Move move) => switch (move) {
  Translate(:final x, :final y) => canvas.translate(x, y),
  Rotate(:final degrees) => canvas.rotate(degrees * math.pi / 180),
  Scale(:final x, :final y) => canvas.scale(x, y),
};

Color _faded(Color color, double opacity) => color.withValues(alpha: color.a * opacity);

/// Paints [marks] on [canvas], in order, the eyes [blink] high (1: open).
void paintMarks(Canvas canvas, List<Mark> marks, {double blink = 1}) {
  for (final mark in marks) {
    switch (mark) {
      case Fill(:final path, :final color, :final opacity):
        canvas.drawPath(path, Paint()..color = _faded(color, opacity));
      case Stroke(:final path, :final color, :final width, :final opacity):
        canvas.drawPath(
          path,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = width
            ..strokeCap = StrokeCap.round
            ..strokeJoin = StrokeJoin.round
            ..color = _faded(color, opacity),
        );
      case Clipped(:final clip, :final children):
        canvas
          ..save()
          ..clipPath(clip);
        paintMarks(canvas, children, blink: blink);
        canvas.restore();
      case Group(:final moves, :final children):
        canvas.save();
        for (final move in moves) {
          _apply(canvas, move);
        }
        paintMarks(canvas, children, blink: blink);
        canvas.restore();
      case Blink(:final center, :final children):
        canvas
          ..save()
          ..translate(center.dx, center.dy)
          ..scale(1, blink)
          ..translate(-center.dx, -center.dy);
        paintMarks(canvas, children, blink: blink);
        canvas.restore();
    }
  }
}

/// Paints a white sticker outline [width] wide around everything [marks] cover (ADR 0036): each
/// opaque fill and line, drawn white and wider, before the drawing itself. The width stays the same
/// inside scaled groups, as a dilation of the whole drawing would make it.
void paintSticker(Canvas canvas, List<Mark> marks, double width, Color color) {
  final paint = Paint()
    ..style = PaintingStyle.stroke
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round
    ..color = color;
  final fill = Paint()..color = color;
  for (final mark in marks) {
    switch (mark) {
      // A see-through mark lies on the body, which is outlined already.
      case Fill(:final opacity) || Stroke(:final opacity) when opacity < 1:
        break;
      case Fill(:final path):
        canvas
          ..drawPath(path, fill)
          ..drawPath(path, paint..strokeWidth = width * 2);
      case Stroke(:final path, width: final lineWidth):
        canvas.drawPath(path, paint..strokeWidth = lineWidth + width * 2);
      // What a clip shows lies inside its own shape, already outlined; an eye lies on the head.
      case Clipped() || Blink():
        break;
      case Group(:final moves, :final children):
        canvas.save();
        var scale = 1.0;
        for (final move in moves) {
          _apply(canvas, move);
          if (move case Scale(:final x)) scale *= x.abs();
        }
        paintSticker(canvas, children, width / scale, color);
        canvas.restore();
    }
  }
}
