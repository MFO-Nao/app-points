import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../creature/drawing.dart' show ellipse;
import '../creature/svg_path.dart';

// The 12 pictures a routine can have (US-44), flat and round in a 32 × 32 box: the drawings of the
// web app's RoutineIcon (docs/reference/routines.html).

/// The ink of the pictograms, the same as the mockup's.
const _ink = Color(0xFF3D3A4B);
const _yellow = Color(0xFFFAC775);
const _blue = Color(0xFF8FC7F0);
const _white = Color(0xFFFFFFFF);
const _pink = Color(0xFFF6A5A0);

/// A shape of a pictogram: filled, outlined, or both.
typedef _Ink = ({Path path, Color? fill, Color? stroke, double width});

_Ink _shape(Path path, {Color? fill, Color? stroke = _ink, double width = 2.2}) =>
    (path: path, fill: fill, stroke: stroke, width: width);

Path _circle(num cx, num cy, num r) => ellipse(cx, cy, r, r);

/// A rounded rectangle, turned by [degrees] around ([ox], [oy]), as SVG's rotate().
Path _rect(num x, num y, num w, num h, num r, {num degrees = 0, num ox = 0, num oy = 0}) {
  final path = Path()
    ..addRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(x.toDouble(), y.toDouble(), w.toDouble(), h.toDouble()),
        Radius.circular(r.toDouble()),
      ),
    );
  if (degrees == 0) return path;
  final turn = Matrix4.identity()
    ..translateByDouble(ox.toDouble(), oy.toDouble(), 0, 1)
    ..rotateZ(degrees * math.pi / 180)
    ..translateByDouble(-ox.toDouble(), -oy.toDouble(), 0, 1);
  return path.transform(turn.storage);
}

final Map<String, List<_Ink>> _drawings = {
  'moon': [
    _shape(
      svgPath(
        'M20,5 C13,6 9,11 9,17 C9,23 14,28 20,28 C23,28 25,27 27,25 C20,25 15,20 15,14 '
        'C15,10 17,7 20,5Z',
      ),
      fill: _yellow,
    ),
    _shape(_circle(24, 9, 1.3), fill: _ink, stroke: null),
  ],
  'sun': [
    _shape(
      svgPath(
        'M16,3 V6 M16,26 V29 M3,16 H6 M26,16 H29 M6.8,6.8 L9,9 M23,23 L25.2,25.2 M6.8,25.2 L9,23 '
        'M23,9 L25.2,6.8',
      ),
    ),
    _shape(_circle(16, 16, 6.5), fill: _yellow),
  ],
  'toothbrush': [
    _shape(_rect(4, 19, 20, 5, 2.5, degrees: -30, ox: 14, oy: 21.5), fill: _blue),
    _shape(svgPath('M19.5 8.5 l2.5 -4 M22.5 10.2 l2.5 -4 M25.5 12 l2.5 -4')),
    _shape(_rect(18, 8, 10, 5, 1.5, degrees: -30, ox: 23, oy: 10.5), fill: _white),
  ],
  'bath': [
    _shape(svgPath('M4 15 H28 V18 C28 23 24 26 19 26 H13 C8 26 4 23 4 18Z'), fill: _blue),
    _shape(svgPath('M8 15 V8 C8 5.8 9.8 4.5 11.6 5.2')),
    _shape(_circle(15, 10, 2.2), fill: _white, width: 1.8),
    _shape(_circle(21, 8, 3), fill: _white, width: 1.8),
    _shape(svgPath('M9 26 L8 29 M23 26 L24 29')),
  ],
  'pajamas': [
    _shape(
      svgPath(
        'M11 5 L6 8 L3 14 L7 16 L9 13 V27 H23 V13 L25 16 L29 14 L26 8 L21 5 C20 7.5 18 8.5 16 8.5 '
        'C14 8.5 12 7.5 11 5Z',
      ),
      fill: const Color(0xFFC6B6F2),
    ),
    for (final (x, y) in [(14, 17), (19, 21), (13, 23), (19, 14)])
      _shape(_circle(x, y, 1.2), fill: _white, stroke: null),
  ],
  'book': [
    _shape(
      svgPath('M16 9 C12 6 7 6 4 7 V25 C7 24 12 24 16 27 C20 24 25 24 28 25 V7 C25 6 20 6 16 9Z'),
      fill: _pink,
    ),
    _shape(svgPath('M16 9 V27')),
    _shape(
      svgPath(
        'M7.5 12 C9.5 11.5 11.5 11.7 13 12.5 M7.5 16 C9.5 15.5 11.5 15.7 13 16.5 '
        'M19 12.5 C20.5 11.7 22.5 11.5 24.5 12',
      ),
      stroke: _white,
      width: 1.8,
    ),
  ],
  'bag': [
    _shape(svgPath('M12 9 V7 C12 5.5 13 4.5 14.5 4.5 H17.5 C19 4.5 20 5.5 20 7 V9')),
    _shape(_rect(5, 9, 22, 18, 5), fill: const Color(0xFF7FD3B4)),
    _shape(svgPath('M5 15 H27')),
    _shape(_rect(13.5, 13, 5, 5, 1.5), fill: _yellow, width: 1.8),
  ],
  'plate': [
    _shape(_circle(16, 17, 10), fill: _white),
    _shape(_circle(16, 17, 6), fill: _yellow, width: 1.8),
    _shape(
      svgPath('M3 5 V11 C3 12.5 4 13.5 5 13.5 V28 M5 5 V11 M7 5 V11 C7 12.5 6 13.5 5 13.5'),
      width: 1.8,
    ),
    _shape(svgPath('M28.5 28 V5 C26.5 6 26 9 26 12 C26 14 27 15 28.5 15'), width: 1.8),
  ],
  'toys': [
    _shape(_rect(4, 15, 24, 12, 3), fill: const Color(0xFFF6C28B)),
    _shape(svgPath('M4 19 H28')),
    _shape(_circle(11, 11, 5), fill: _pink),
    _shape(_rect(17, 6, 8, 8, 1.5, degrees: 12, ox: 21, oy: 10), fill: _blue),
  ],
  'heart': [
    _shape(
      svgPath(
        'M16 27 C9 22 4 17.5 4 12 C4 8.5 6.7 6 10 6 C12.5 6 14.6 7.4 16 9.5 C17.4 7.4 19.5 6 22 6 '
        'C25.3 6 28 8.5 28 12 C28 17.5 23 22 16 27Z',
      ),
      fill: _pink,
    ),
    _shape(svgPath('M9.5 11 C9.8 9.8 10.8 9 12 9'), stroke: _white, width: 1.8),
  ],
  'star': [
    _shape(
      svgPath(
        'M16 3.5 L19.6 11.2 L28 12.2 L21.8 17.9 L23.5 26.2 L16 22 L8.5 26.2 L10.2 17.9 L4 12.2 '
        'L12.4 11.2Z',
      ),
      fill: _yellow,
    ),
  ],
  'sport': [
    _shape(_circle(16, 16, 11.5), fill: _white),
    _shape(svgPath('M16 10.5 L20.8 14 L19 19.6 H13 L11.2 14Z'), fill: _ink, stroke: null),
    _shape(
      svgPath('M16 10.5 V5 M20.8 14 L26.5 12 M19 19.6 L22.5 25 M13 19.6 L9.5 25 M11.2 14 L5.5 12'),
      width: 1.8,
    ),
  ],
};

/// The routine pictures drawn, by id: every one of routineIcons has its drawing.
Iterable<String> get drawnRoutineIcons => _drawings.keys;

/// A routine's picture. Decorative: the routine's name says what it is, so VoiceOver skips it.
class RoutineIcon extends StatelessWidget {
  const RoutineIcon({super.key, required this.icon, this.size = 28});

  final String icon;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CustomPaint(
      size: Size.square(size),
      painter: _RoutineIconPainter(_drawings[icon] ?? _drawings['moon']!),
    ),
  );
}

class _RoutineIconPainter extends CustomPainter {
  _RoutineIconPainter(this.shapes);

  final List<_Ink> shapes;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 32);
    for (final shape in shapes) {
      if (shape.fill case final fill?) {
        canvas.drawPath(shape.path, Paint()..color = fill);
      }
      if (shape.stroke case final stroke?) {
        canvas.drawPath(
          shape.path,
          Paint()
            ..color = stroke
            ..style = PaintingStyle.stroke
            ..strokeWidth = shape.width
            ..strokeCap = StrokeCap.round
            ..strokeJoin = StrokeJoin.round,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_RoutineIconPainter old) => old.shapes != shapes;
}
