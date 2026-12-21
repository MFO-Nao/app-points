import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../components/creature/drawing.dart' show CreatureColors;
import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart';
import '../../data/points_repository.dart';
import '../../domain/points_text.dart';
import '../../domain/progress.dart';
import '../celebration/evolution_celebration.dart';
import '../children/children_messages.dart';
import '../children/children_store.dart';
import '../history/history_screen.dart';
import '../points/give_points_sheet.dart';
import 'action_bar.dart';

/// A child's screen (ADR 0033): the total in the header, the creature's scene, the way to the next
/// stage, « Maintenant », and the fixed bar to give points. Each rise of the total, from this phone
/// or the other, makes the creature react, and a new stage is celebrated.
class ChildScreen extends ConsumerStatefulWidget {
  const ChildScreen({super.key, required this.store, required this.childId});

  final ChildrenStore store;
  final String childId;

  @override
  ConsumerState<ChildScreen> createState() => _ChildScreenState();
}

class _ChildScreenState extends ConsumerState<ChildScreen> {
  int? _seen;
  var _reactions = 0;

  /// Shown one at a time, the hatching first; `rise` numbers the rise of the total that brought it,
  /// so the same stage celebrated twice in a row is shown twice.
  final _celebrations = <({int rise, Stage stage})>[];

  (Child, int)? get _child => switch (widget.store.state) {
    final ChildrenReady ready => switch (ready.children.where((c) => c.id == widget.childId)) {
      final found when found.isNotEmpty => (found.first, ready.totalOf(found.first)),
      _ => null,
    },
    _ => null,
  };

  @override
  void initState() {
    super.initState();
    _seen = _child?.$2;
    widget.store.addListener(_follow);
  }

  @override
  void dispose() {
    widget.store.removeListener(_follow);
    super.dispose();
  }

  void _follow() {
    final total = _child?.$2;
    if (total == null) return;
    final seen = _seen;
    _seen = total;
    if (seen == null || total <= seen) return;
    setState(() {
      _reactions++;
      _celebrations.addAll([
        for (final stage in stagesToCelebrate(seen, total)) (rise: _reactions, stage: stage),
      ]);
    });
  }

  Future<void> _give(Child child) async {
    final gift = await showGivePointsSheet(
      context,
      color: CreatureColors(child.palette).body,
      give: (gift) => ref.read(pointsRepositoryProvider).givePoints(child.id, gift),
    );
    // The new total makes the creature react, as for points given on the other phone.
    if (gift != null) widget.store.gave(child.id, gift.points);
  }

  void _openHistory(Child child) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => HistoryScreen(store: widget.store, childId: child.id),
    ),
  );

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.store,
    builder: (context, _) => switch ((widget.store.state, _child)) {
      (_, (final child, final total)) => _screen(child, total),
      (ChildrenLoading(), _) => const Scaffold(
        body: Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement')),
      ),
      (ChildrenFailed(:final failure), _) => _message([
        ErrorText(dataMessages[failure]!),
        const SizedBox(height: 24),
        PrimaryButton(label: 'Réessayer', onPressed: widget.store.retry),
      ]),
      _ => _message([
        Semantics(
          liveRegion: true,
          child: Text(
            "Cet enfant n'est pas dans ta famille.",
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
          ),
        ),
        const SizedBox(height: 24),
        SecondaryButton(label: 'Retour aux enfants', onPressed: () => Navigator.of(context).pop()),
      ]),
    },
  );

  Widget _message(List<Widget> children) => Scaffold(
    appBar: AppBar(backgroundColor: Colors.transparent),
    body: Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(mainAxisSize: MainAxisSize.min, children: children),
      ),
    ),
  );

  Widget _screen(Child child, int total) {
    final text = Theme.of(context).textTheme;
    final colors = CreatureColors(child.palette);
    final progress = progressFor(total);
    final next = progress.next;
    // The egg stays on screen until its hatching has been shown: the baby is a surprise.
    final hatching = _celebrations.any((c) => identical(c.stage, stages[1]));
    final stage = hatching ? stages.first : progress.stage;
    final remaining = next == null
        ? 'Forme finale'
        : 'Encore ${pointsText(progress.pointsToNext)} avant ${next.label}';
    final celebration = _celebrations.firstOrNull;
    return Stack(
      children: [
        Scaffold(
          appBar: AppBar(
            backgroundColor: Colors.transparent,
            titleSpacing: 0,
            title: Row(
              children: [
                // A long first name goes onto another line: the total keeps its own.
                Expanded(
                  child: Semantics(
                    header: true,
                    child: Text(
                      child.firstName,
                      style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Semantics(
                  label: pointsText(total),
                  excludeSemantics: true,
                  child: DecoratedBox(
                    decoration: const BoxDecoration(
                      color: EcloColors.surface,
                      borderRadius: BorderRadius.all(Radius.circular(999)),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                      child: Text(
                        shortPointsText(total),
                        key: const Key('total'),
                        style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ),
                  ),
                ),
                LinkButton(label: 'Historique', onPressed: () => _openHistory(child)),
                const SizedBox(width: 4),
              ],
            ),
          ),
          body: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // The scene: a fixed height, whatever shows in it.
                SizedBox(
                  height: 300,
                  child: Center(
                    child: Creature(
                      species: child.species,
                      stage: stage,
                      palette: child.palette,
                      cracked: hatching || isAboutToHatch(total),
                      interactive: true,
                      reactions: _reactions,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Semantics(
                  container: true,
                  label: 'Progression',
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.baseline,
                        textBaseline: TextBaseline.alphabetic,
                        children: [
                          Text(
                            stage.label,
                            style: text.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              // During the hatching, nothing tells what comes out.
                              hatching ? '' : remaining,
                              key: const Key('remaining'),
                              textAlign: TextAlign.end,
                              style: text.bodyMedium?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: EcloColors.foreground.withValues(alpha: 0.7),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Semantics(
                        label: next == null ? 'Progression' : 'Progression vers ${next.label}',
                        value: hatching ? null : remaining,
                        excludeSemantics: true,
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(8),
                          child: LinearProgressIndicator(
                            value: hatching ? 1 : progress.ratio,
                            minHeight: 12,
                            color: colors.body,
                            backgroundColor: EcloColors.foreground.withValues(alpha: 0.1),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                Semantics(
                  header: true,
                  child: Text(
                    'Maintenant',
                    style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800),
                  ),
                ),
                const SizedBox(height: 8),
                DecoratedBox(
                  decoration: const BoxDecoration(
                    color: EcloColors.surface,
                    borderRadius: BorderRadius.all(Radius.circular(24)),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    child: Text(
                      'Rien en attente. Bravo ${child.firstName} !',
                      textAlign: TextAlign.center,
                      style: text.bodyLarge?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: EcloColors.foreground.withValues(alpha: 0.7),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          bottomNavigationBar: ActionBar(
            onGive: () => _give(child),
            onPrepare: () => showPrepareSheet(context),
          ),
        ),
        if (celebration != null)
          Positioned.fill(
            child: BlockSemantics(
              child: Material(
                type: MaterialType.transparency,
                child: EvolutionCelebration(
                  key: ValueKey((celebration.rise, celebration.stage.id)),
                  stage: celebration.stage,
                  species: child.species,
                  palette: child.palette,
                  onClose: () => setState(() => _celebrations.removeAt(0)),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
