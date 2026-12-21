import 'package:material_ui/material_ui.dart';

import '../../components/creature/drawing.dart' show CreatureColors;
import '../../config/game.dart';
import '../../config/theme.dart';

/// The six palettes of the game, as round swatches of their body colour.
class ColorPicker extends StatelessWidget {
  const ColorPicker({super.key, required this.value, required this.onChanged});

  final Palette value;
  final ValueChanged<Palette> onChanged;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            "Couleur de l'œuf",
            style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            for (final (index, palette) in palettes.indexed) ...[
              if (index > 0) const SizedBox(width: 8),
              Expanded(
                child: Semantics(
                  inMutuallyExclusiveGroup: true,
                  checked: palette == value,
                  button: true,
                  label: palette.label,
                  excludeSemantics: true,
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => onChanged(palette),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 44),
                      child: AspectRatio(
                        aspectRatio: 1,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: CreatureColors(palette).body,
                            border: Border.all(
                              width: 4,
                              color: palette == value ? EcloColors.foreground : EcloColors.surface,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ],
    );
  }
}
