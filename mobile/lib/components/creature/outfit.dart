import '../../config/game.dart';
import 'accessory_drawings.dart';
import 'marks.dart';

// Where the accessories sit on a creature, from the web app's species/outfit.tsx (ADR 0013): each
// one is placed from the head, so it fits every species at every stage.

/// Where the head is: its middle, its half width and height, the height of its eyes and how far
/// each eye is from the middle.
class Head {
  const Head(this.cx, this.cy, this.rx, this.ry, {required this.eyesY, required this.eyesGap});
  final double cx, cy, rx, ry, eyesY, eyesGap;
}

/// Where an accessory sits, in the body's coordinates (feet at the origin).
typedef _Placement = ({double x, double y, double scale, double rotate});

_Placement _at(double x, double y, double scale, [double rotate = 0]) =>
    (x: x, y: y, scale: scale, rotate: rotate);

_Placement _onEyes(Head h) => _at(h.cx, h.eyesY, h.eyesGap / 22);
_Placement _onForehead(Head h, double size, double rotate) =>
    _at(h.cx + h.rx * 0.9, h.cy - h.ry * 0.62, h.rx / size, rotate);
_Placement _underChin(Head h, double down, double size) =>
    _at(h.cx, h.cy + h.ry * down, h.rx / size);
_Placement _onTop(Head h, double up, double size) => _at(h.cx, h.cy - h.ry * up, h.rx / size);

/// The placement of each accessory. What goes on the forehead sits on its side, to show under a
/// hat and leave the tuft alone. Part of the creature's look, not a game value.
final Map<String, _Placement Function(Head)> _placements = {
  'bow': (h) => _onForehead(h, 82, 24),
  'glasses': _onEyes,
  'sunglasses': _onEyes,
  'heart-glasses': _onEyes,
  'hero-mask': _onEyes,
  'beanie': (h) => _onTop(h, 1.2, 58),
  'flower': (h) => _onForehead(h, 88, 15),
  'scarf': (h) => _underChin(h, 1.3, 50),
  // Shorter than the scarf: the baby's neck is close to the ground.
  'bandana': (h) => _underChin(h, 1.28, 58),
  'medal': (h) => _underChin(h, 1.28, 60),
  'bowtie': (h) => _underChin(h, 1.32, 56),
  'cap': (h) => _onTop(h, 1.12, 58),
  'wizard-hat': (h) => _onTop(h, 1.14, 55),
  'ladybug': (h) => _onForehead(h, 88, 25),
  'star': (h) => _onForehead(h, 94, 15),
  'crown': (h) => _onTop(h, 1.22, 66),
};

/// The layer of the body each slot belongs to: what hides its accessory, and what it hides.
enum Layer { neck, hat, face }

const _layers = {'head': Layer.hat, 'eyes': Layer.face, 'neck': Layer.neck, 'forehead': Layer.face};

/// The accessories a creature wears, by layer, ready for its body to draw at the right depth.
class Outfit {
  const Outfit({this.neck = const [], this.hat = const [], this.face = const []});

  /// Over the body, under the head, so that it never hides the mouth.
  final List<Mark> neck;

  /// Over the head. The tuft is tucked under it.
  final List<Mark> hat;

  /// Over everything.
  final List<Mark> face;

  static const none = Outfit();
}

/// The accessories [worn] (ids) placed on [head]. Unknown ids are left out.
Outfit outfitOf(List<String> worn, Head head) {
  List<Mark> layer(Layer name) => [
    for (final accessory in accessories)
      if (worn.contains(accessory.id) && _layers[accessory.slot] == name)
        if ((_placements[accessory.id], accessoryDrawings[accessory.id]) case (
          final place?,
          final drawing?,
        ))
          () {
            final p = place(head);
            return Group([
              Translate(p.x, p.y),
              Rotate(p.rotate),
              Scale((p.scale * 100).round() / 100),
            ], drawing);
          }(),
  ];
  return Outfit(neck: layer(Layer.neck), hat: layer(Layer.hat), face: layer(Layer.face));
}
