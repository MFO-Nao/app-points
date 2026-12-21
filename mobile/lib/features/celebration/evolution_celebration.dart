import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../components/creature/drawing.dart' show CreatureColors;
import '../../components/ui/buttons.dart';
import '../../config/game.dart';

/// How long the egg takes to hatch, and a creature to grow, before the stage shows.
const hatchDuration = Duration(milliseconds: 1800);
const growDuration = Duration(milliseconds: 900);

/// Full-screen announcement of a new stage, as the web app's EvolutionCelebration: at the baby
/// stage the egg hatches, then the species is told. Any tap closes it. With « Réduire les
/// animations », everything shows at once.
class EvolutionCelebration extends StatefulWidget {
  const EvolutionCelebration({
    super.key,
    required this.stage,
    required this.species,
    required this.palette,
    required this.onClose,
    this.accessories = const [],
  });

  /// The stage just reached.
  final Stage stage;
  final Species species;
  final Palette palette;
  final VoidCallback onClose;

  /// What the creature wears, by id.
  final List<String> accessories;

  @override
  State<EvolutionCelebration> createState() => _EvolutionCelebrationState();
}

class _EvolutionCelebrationState extends State<EvolutionCelebration>
    with SingleTickerProviderStateMixin {
  late final _hatching = identical(widget.stage, stages[1]);
  late final _clock = AnimationController(
    vsync: this,
    duration: _hatching ? hatchDuration : growDuration,
  );

  // Until the baby is out, the species is a surprise, for VoiceOver too (ADR 0017).
  var _revealed = false;

  @override
  void initState() {
    super.initState();
    _clock.addStatusListener((status) {
      if (status == AnimationStatus.completed && mounted && !_revealed) {
        setState(() => _revealed = true);
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _revealed = true;
      _clock.value = 1;
    } else if (_clock.isDismissed) {
      _clock.forward();
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  Animation<double> _between(double begin, double end, [Curve curve = Curves.easeOut]) =>
      CurvedAnimation(
        parent: _clock,
        curve: Interval(begin, end, curve: curve),
      );

  @override
  Widget build(BuildContext context) {
    final colors = CreatureColors(widget.palette);
    final text = Theme.of(context).textTheme;
    final creature = Creature(
      species: widget.species,
      stage: widget.stage,
      palette: widget.palette,
      accessories: widget.accessories,
    );
    final shown = _hatching
        ? Stack(
            alignment: Alignment.bottomCenter,
            children: [
              FadeTransition(
                opacity: ReverseAnimation(_between(0.45, 0.65)),
                child: ScaleTransition(
                  scale: Tween(begin: 1.0, end: 1.15).animate(_between(0, 0.6, Curves.easeIn)),
                  alignment: Alignment.bottomCenter,
                  child: Creature(
                    species: widget.species,
                    stage: stages.first,
                    palette: widget.palette,
                    cracked: true,
                  ),
                ),
              ),
              FadeTransition(
                opacity: _between(0.5, 0.7),
                child: ScaleTransition(
                  scale: Tween(
                    begin: 0.6,
                    end: 1.0,
                  ).animate(_between(0.5, 0.85, Curves.elasticOut)),
                  alignment: Alignment.bottomCenter,
                  child: creature,
                ),
              ),
            ],
          )
        : ScaleTransition(
            scale: Tween(begin: 0.7, end: 1.0).animate(_between(0, 0.8, Curves.elasticOut)),
            alignment: Alignment.bottomCenter,
            child: creature,
          );
    final title = _hatching ? 'Ton œuf a éclos !' : 'Ta créature a grandi !';
    return Semantics(
      scopesRoute: true,
      explicitChildNodes: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        // VoiceOver closes it with « Continuer ».
        excludeFromSemantics: true,
        onTap: widget.onClose,
        child: ColoredBox(
          color: colors.light,
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  const Spacer(),
                  Semantics(
                    container: true,
                    header: true,
                    namesRoute: true,
                    liveRegion: true,
                    child: Text(
                      title,
                      textAlign: TextAlign.center,
                      style: text.headlineMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: colors.dark,
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 280),
                    // Read once out: what it is, and its stage.
                    child: ExcludeSemantics(
                      excluding: !_revealed,
                      child: Semantics(container: true, child: shown),
                    ),
                  ),
                  const SizedBox(height: 16),
                  FadeTransition(
                    opacity: _between(0.75, 1),
                    child: ExcludeSemantics(
                      excluding: !_revealed,
                      child: Column(
                        children: [
                          if (_hatching)
                            Text(
                              widget.species.reveal,
                              key: const Key('celebration-species'),
                              textAlign: TextAlign.center,
                              style: text.headlineLarge?.copyWith(
                                fontWeight: FontWeight.w800,
                                color: colors.dark,
                              ),
                            ),
                          Text(
                            widget.stage.label,
                            key: const Key('celebration-stage'),
                            style: (_hatching ? text.headlineSmall : text.displayMedium)?.copyWith(
                              fontWeight: FontWeight.w800,
                              color: colors.dark,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const Spacer(),
                  SecondaryButton(label: 'Continuer', onPressed: widget.onClose),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
