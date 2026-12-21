import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../components/ui/buttons.dart';
import '../../config/game.dart';
import '../../config/theme.dart';

/// Every creature: each species from its egg to the adult, then its egg and its adult in each
/// palette, like the web app's /demo/creature page. Each one reacts to a touch.
class CreatureDemoScreen extends StatelessWidget {
  const CreatureDemoScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final first = palettes.first;
    return Scaffold(
      appBar: AppBar(title: const Text('Les créatures')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          for (final kind in species) ...[
            _Title('${kind.eggLabel} → ${kind.label.toLowerCase()}', level: 1),
            _Grid([
              _Figure(
                Creature(interactive: true, species: kind, stage: stages.first, palette: first),
                stages.first.label,
              ),
              _Figure(
                Creature(
                  interactive: true,
                  species: kind,
                  stage: stages.first,
                  palette: first,
                  cracked: true,
                ),
                "Bientôt l'éclosion",
              ),
              for (final stage in stages.skip(1))
                _Figure(
                  Creature(interactive: true, species: kind, stage: stage, palette: first),
                  stage.label,
                ),
            ]),
            const _Title("L'œuf dans les six palettes"),
            _Grid([
              for (final palette in palettes)
                _Figure(
                  Creature(interactive: true, species: kind, stage: stages.first, palette: palette),
                  palette.label,
                ),
            ]),
            _Title("L'adulte dans les six palettes"),
            _Grid([
              for (final palette in palettes)
                _Figure(
                  Creature(interactive: true, species: kind, stage: stages.last, palette: palette),
                  palette.label,
                ),
            ]),
          ],
        ],
      ),
    );
  }
}

class _Title extends StatelessWidget {
  const _Title(this.text, {this.level = 2});
  final String text;
  final int level;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: EdgeInsets.only(top: level == 1 ? 24 : 16, bottom: 8),
      child: Semantics(
        header: true,
        child: Text(text, style: level == 1 ? theme.titleLarge : theme.titleSmall),
      ),
    );
  }
}

class _Grid extends StatelessWidget {
  const _Grid(this.children);
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => GridView.count(
    crossAxisCount: 2,
    mainAxisSpacing: 12,
    crossAxisSpacing: 12,
    childAspectRatio: 0.9,
    shrinkWrap: true,
    physics: const NeverScrollableScrollPhysics(),
    children: children,
  );
}

class _Figure extends StatelessWidget {
  const _Figure(this.creature, this.caption);
  final Widget creature;
  final String caption;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: EcloColors.creatureBackdrop,
      borderRadius: BorderRadius.circular(16),
    ),
    child: Padding(
      padding: const EdgeInsets.all(8),
      child: Column(
        children: [
          Expanded(child: creature),
          ExcludeSemantics(child: Text(caption, textAlign: TextAlign.center)),
        ],
      ),
    ),
  );
}

/// Opens the page of every creature.
class CreatureDemoLink extends StatelessWidget {
  const CreatureDemoLink({super.key});

  @override
  Widget build(BuildContext context) => LinkButton(
    label: 'Voir toutes les créatures',
    onPressed: () =>
        Navigator.of(context)
            .push(MaterialPageRoute<void>(builder: (_) => const CreatureDemoScreen())),
  );
}
