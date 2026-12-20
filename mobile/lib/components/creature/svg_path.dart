import 'dart:ui';

// The creature is drawn with the path data of the web app's SVG creature (docs/reference/
// creature-v3.html, ADR 0036): this reads it into Flutter paths. Only the commands those drawings
// use: M L H V C Q A Z, absolute or relative.

final _token = RegExp(r'[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?');

/// The path described by [data], in SVG path syntax.
Path svgPath(String data) {
  final tokens = _token.allMatches(data).map((match) => match[0]!).toList();
  final path = Path();
  var index = 0;
  var command = '';
  var current = Offset.zero;
  var start = Offset.zero;

  double number() {
    if (index >= tokens.length) throw FormatException('Missing number in "$data"');
    final value = double.tryParse(tokens[index]);
    if (value == null) throw FormatException('Expected a number at "${tokens[index]}" in "$data"');
    index++;
    return value;
  }

  bool flag() => number() != 0;

  while (index < tokens.length) {
    if (double.tryParse(tokens[index]) == null) {
      command = tokens[index++];
    } else if (command.isEmpty) {
      throw FormatException('Path "$data" must start with a command');
    }
    final relative = command == command.toLowerCase();
    Offset point(double x, double y) => relative ? current + Offset(x, y) : Offset(x, y);
    switch (command.toUpperCase()) {
      case 'M':
        current = start = point(number(), number());
        path.moveTo(current.dx, current.dy);
        // Pairs after a move are lines.
        command = relative ? 'l' : 'L';
      case 'L':
        current = point(number(), number());
        path.lineTo(current.dx, current.dy);
      case 'H':
        final x = number();
        current = Offset(relative ? current.dx + x : x, current.dy);
        path.lineTo(current.dx, current.dy);
      case 'V':
        final y = number();
        current = Offset(current.dx, relative ? current.dy + y : y);
        path.lineTo(current.dx, current.dy);
      case 'C':
        final a = point(number(), number());
        final b = point(number(), number());
        current = point(number(), number());
        path.cubicTo(a.dx, a.dy, b.dx, b.dy, current.dx, current.dy);
      case 'Q':
        final a = point(number(), number());
        current = point(number(), number());
        path.quadraticBezierTo(a.dx, a.dy, current.dx, current.dy);
      case 'A':
        final radius = Radius.elliptical(number(), number());
        final rotation = number();
        final largeArc = flag();
        final clockwise = flag();
        current = point(number(), number());
        path.arcToPoint(
          current,
          radius: radius,
          rotation: rotation,
          largeArc: largeArc,
          clockwise: clockwise,
        );
      case 'Z':
        path.close();
        current = start;
        command = '';
      default:
        throw FormatException('Unsupported command "$command" in "$data"');
    }
  }
  return path;
}
