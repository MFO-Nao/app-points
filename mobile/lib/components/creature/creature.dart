import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../config/game.dart';
import 'creature_drawing.dart';
import 'marks.dart';

/// The white sticker outline around the creature, in frame units (ADR 0036).
const _stickerWidth = 4.0;
const _ground = Color(0xFF888780);

/// What VoiceOver reads for a creature. Until it hatches, only the kind of egg is told, never the
/// species (ADR 0017).
String creatureLabel(Species species, Stage stage, Palette palette, {bool cracked = false}) {
  final egg = identical(stage, stages.first);
  final kind = (egg ? species.eggLabel : species.label).toLowerCase();
  return 'Créature ${palette.label.toLowerCase()}, stade ${stage.label.toLowerCase()}, $kind'
      '${egg && cracked ? ', œuf qui va bientôt éclore' : ''}';
}

/// A child's creature, drawn for a species, at a stage and in a palette (option B of the design
/// workshop, ADR 0036). [cracked]: the egg is about to hatch (see isAboutToHatch).
class Creature extends StatelessWidget {
  const Creature({
    super.key,
    required this.species,
    required this.stage,
    required this.palette,
    this.cracked = false,
  });

  final Species species;
  final Stage stage;
  final Palette palette;
  final bool cracked;

  @override
  Widget build(BuildContext context) => Semantics(
    image: true,
    label: creatureLabel(species, stage, palette, cracked: cracked),
    excludeSemantics: true,
    child: AspectRatio(
      aspectRatio: frameWidth / frameHeight,
      child: CustomPaint(
        painter: CreaturePainter(creatureArt(species, stage, palette, cracked: cracked)),
      ),
    ),
  );
}

class CreaturePainter extends CustomPainter {
  CreaturePainter(this.art);
  final CreatureArt art;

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
      ..translate(frameWidth / 2 - art.shiftX, groundY)
      ..scale(art.scale);
    paintSticker(canvas, art.marks, _stickerWidth / art.scale, const Color(0xFFFFFFFF));
    paintMarks(canvas, art.marks);
    canvas.restore();
  }

  @override
  bool shouldRepaint(CreaturePainter oldDelegate) => !identical(oldDelegate.art, art);
}
