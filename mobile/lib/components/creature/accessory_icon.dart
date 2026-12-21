import 'package:material_ui/material_ui.dart';

import 'accessory_drawings.dart';
import 'marks.dart';

/// An accessory on its own, as the wardrobe and its celebration show it. Decorative: its name is
/// always written next to it.
class AccessoryIcon extends StatelessWidget {
  const AccessoryIcon(this.id, {super.key, this.size = 44});

  final String id;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: SizedBox.square(
      dimension: size,
      child: CustomPaint(painter: _AccessoryPainter(accessoryDrawings[id] ?? const [])),
    ),
  );
}

class _AccessoryPainter extends CustomPainter {
  _AccessoryPainter(this.marks);
  final List<Mark> marks;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..save()
      ..translate(size.width / 2, size.height / 2)
      // The drawings fill a 100 × 100 box; a margin keeps their outline in.
      ..scale(size.shortestSide / 110);
    paintMarks(canvas, marks);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_AccessoryPainter oldDelegate) => !identical(oldDelegate.marks, marks);
}
