import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';

/// The egg of the app's icon, the mirror of src/components/brand/EggIcon.tsx, drawn on a 100 × 100
/// grid scaled to [size].
class EggIcon extends StatelessWidget {
  const EggIcon({super.key, required this.size});

  final double size;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(size: Size.square(size), painter: const _EggPainter());
  }
}

class _EggPainter extends CustomPainter {
  const _EggPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 100, size.height / 100);
    final shell = Path()
      ..moveTo(50, 6)
      ..cubicTo(29, 6, 15, 40, 15, 61)
      ..cubicTo(15, 82, 31, 95, 50, 95)
      ..cubicTo(69, 95, 85, 82, 85, 61)
      ..cubicTo(85, 40, 71, 6, 50, 6)
      ..close();
    canvas.drawPath(shell, Paint()..color = EcloColors.egg);
    canvas.drawOval(
      Rect.fromCenter(center: const Offset(36, 34), width: 14, height: 22),
      Paint()..color = EcloColors.eggShine,
    );
    final spot = Paint()..color = EcloColors.eggSpot;
    canvas.drawCircle(const Offset(62, 46), 7, spot);
    canvas.drawCircle(const Offset(40, 70), 5, spot);
    canvas.drawCircle(const Offset(66, 74), 4, spot);
  }

  @override
  bool shouldRepaint(_EggPainter oldDelegate) => false;
}
