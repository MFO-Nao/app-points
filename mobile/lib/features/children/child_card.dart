import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../components/creature/drawing.dart' show CreatureColors;
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart';
import '../../domain/points_text.dart';
import '../../domain/progress.dart';

/// A child on the home screen: their creature, first name, stage and total, as the web app's card.
/// Stage and crack come from the total, never stored. A tap opens the child's screen.
class ChildCard extends StatelessWidget {
  const ChildCard({super.key, required this.child, required this.total, required this.onTap});

  final Child child;
  final int total;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final progress = progressFor(total);
    final stage = progress.stage;
    final next = progress.next;
    final remaining = next == null
        ? 'Forme finale'
        : 'Encore ${shortPointsText(progress.pointsToNext)} avant ${next.label}';
    return Semantics(
      container: true,
      button: true,
      onTap: onTap,
      label: '${child.firstName}, ${stage.label.toLowerCase()}, ${pointsText(total)}. $remaining',
      excludeSemantics: true,
      child: Material(
        color: EcloColors.surface,
        borderRadius: BorderRadius.circular(24),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Creature(
                  species: child.species,
                  stage: stage,
                  palette: child.palette,
                  cracked: isAboutToHatch(total, stages, eggCrackRatio),
                ),
                Text(
                  child.firstName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: text.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                ),
                Text(
                  '${stage.label} · ${shortPointsText(total)}',
                  style: text.bodyMedium?.copyWith(
                    color: EcloColors.foreground.withValues(alpha: 0.7),
                  ),
                ),
                const SizedBox(height: 8),
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: LinearProgressIndicator(
                    value: progress.ratio,
                    minHeight: 8,
                    color: CreatureColors(child.palette).body,
                    backgroundColor: EcloColors.foreground.withValues(alpha: 0.1),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
