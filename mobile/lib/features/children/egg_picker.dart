import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../config/game.dart';
import '../../config/theme.dart';

/// The three kinds of egg, drawn in the chosen colour. Only the kind of egg is shown and read, never
/// the species inside (ADR 0017).
class EggPicker extends StatelessWidget {
  const EggPicker({super.key, required this.value, required this.palette, required this.onChanged});

  final Species value;
  final Palette palette;
  final ValueChanged<Species> onChanged;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            "Type d'œuf",
            style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            for (final (index, kind) in species.indexed) ...[
              if (index > 0) const SizedBox(width: 12),
              Expanded(
                child: Semantics(
                  inMutuallyExclusiveGroup: true,
                  checked: kind == value,
                  button: true,
                  label: kind.eggLabel,
                  excludeSemantics: true,
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => onChanged(kind),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: EcloColors.surface,
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(
                          width: 4,
                          color: kind == value ? EcloColors.foreground : EcloColors.surface,
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(4),
                        child: Creature(species: kind, stage: stages.first, palette: palette),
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
