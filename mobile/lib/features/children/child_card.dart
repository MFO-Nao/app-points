import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../components/creature/drawing.dart' show CreatureColors;
import '../../components/ui/gift_gauge_bar.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../care/care_scene.dart';
import '../../data/children_repository.dart';
import '../../domain/gift_gauge.dart';
import '../../domain/mission.dart';
import '../../domain/points_text.dart';
import '../../domain/progress.dart';
import '../../domain/wardrobe.dart';

/// A child on the home screen: their creature, first name, stage and total, as the web app's card.
/// Stage, crack, outfit and gifts come from the total, never stored. A tap opens the child's
/// screen. The home stays in day mode: a creature asleep only shows a little moon, and a poop waiting
/// a little poop.
class ChildCard extends StatelessWidget {
  const ChildCard({
    super.key,
    required this.child,
    required this.total,
    required this.onTap,
    this.missions = 0,
    this.poop = false,
    this.asleep = false,
    this.routine,
  });

  final Child child;
  final int total;
  final VoidCallback onTap;

  /// How many missions the child has running.
  final int missions;

  /// A poop waits by the creature, to be cleaned.
  final bool poop;

  /// The creature sleeps.
  final bool asleep;

  /// The routine showing now, with its progress (« Routine : 2/4 »), or none (US-45).
  final String? routine;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final progress = progressFor(total);
    final stage = progress.stage;
    final next = progress.next;
    final gauge = giftGauge(total);
    final running = missions > 0 ? runningCountText(missions) : null;
    // An egg never sleeps, and has nothing to clean.
    final hatched = !identical(stage, stages.first);
    final poopWaits = hatched && poop;
    final sleeps = hatched && asleep;
    final remaining = next == null
        ? 'Forme finale'
        : 'Encore ${shortPointsText(progress.pointsToNext)} avant ${next.label}';
    return Semantics(
      container: true,
      button: true,
      onTap: onTap,
      label:
          '${child.firstName}, ${stage.label.toLowerCase()}, ${pointsText(total)}. $remaining${running == null ? '' : '. $running'}${routine == null ? '' : '. $routine'}'
          '${poopWaits ? '. Un caca à nettoyer' : ''}${sleeps ? '. Dort' : ''}',
      excludeSemantics: true,
      child: Material(
        color: EcloColors.surface,
        borderRadius: BorderRadius.circular(24),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Stack(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 12, 12, 16),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Creature(
                      species: child.species,
                      stage: stage,
                      palette: child.palette,
                      cracked: isAboutToHatch(total, stages, eggCrackRatio),
                      accessories: [
                        for (final accessory in wornAccessories(child.accessories, total))
                          accessory.id,
                      ],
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
                    // The same gifts as on the child's screen; the card says the rest.
                    GiftGaugeBar(
                      ratio: gauge.ratio,
                      colors: CreatureColors(child.palette),
                      gifts: gauge.gifts,
                      height: 8,
                      giftSize: 22,
                      label: '',
                      value: null,
                    ),
                    if (running != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        running,
                        key: const Key('missions-running'),
                        style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ],
                    if (routine case final routine?) ...[
                      const SizedBox(height: 4),
                      Text(
                        routine,
                        key: const Key('routine-progress'),
                        style: text.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ],
                  ],
                ),
              ),
              if (poopWaits || sleeps)
                Positioned(
                  top: 8,
                  right: 12,
                  child: Row(
                    children: [
                      if (sleeps) const SleepingMark(),
                      if (sleeps && poopWaits) const SizedBox(width: 4),
                      if (poopWaits) const PoopMark(),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
