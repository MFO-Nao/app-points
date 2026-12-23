import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../components/creature/drawing.dart' show CreatureColors;
import '../../components/ui/buttons.dart';
import '../../components/ui/gift_gauge_bar.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart';
import '../../data/points_repository.dart';
import '../../data/wardrobe_seen.dart';
import '../../domain/accessories.dart';
import '../../domain/gift_gauge.dart';
import '../../domain/mission.dart';
import '../../domain/points_text.dart';
import '../../domain/progress.dart';
import '../../domain/routine.dart' show todayRoutinesText;
import '../../domain/wardrobe.dart';
import '../care/care_messages.dart';
import '../care/care_scene.dart';
import '../care/child_care.dart';
import '../care/meals_store.dart';
import '../care/sleeps_store.dart';
import '../celebration/accessory_celebration.dart';
import '../celebration/evolution_celebration.dart';
import '../children/children_messages.dart';
import '../children/children_store.dart';
import '../history/clock.dart';
import '../history/history_screen.dart';
import '../missions/child_missions.dart';
import '../missions/launch_mission_sheet.dart';
import '../missions/mission_bubble.dart';
import '../missions/mission_card.dart';
import '../missions/missions_store.dart';
import '../missions/other_missions.dart';
import '../points/give_points_sheet.dart';
import '../routines/child_routines.dart';
import '../routines/routine_card.dart';
import '../routines/routines_sheet.dart';
import '../routines/routines_store.dart';
import '../sound/sound_player.dart';
import '../sound/sounds.dart';
import '../wardrobe/wardrobe_sheet.dart';
import 'action_bar.dart';

/// A child's screen (ADR 0033): the total in the header, the creature's scene, the way to the next
/// stage, « Maintenant » with the child's missions, and the fixed bar to give points. Each rise of
/// the total, from this phone or the other, makes the creature react, and a new stage is celebrated.
/// Once hatched, the creature is fed, cleaned and put to bed in its scene (ADR 0028): asleep, the
/// screen turns to night.
class ChildScreen extends ConsumerStatefulWidget {
  const ChildScreen({
    super.key,
    required this.store,
    required this.missions,
    required this.meals,
    required this.sleeps,
    required this.routines,
    required this.childId,
  });

  final ChildrenStore store;
  final MissionsStore missions;
  final MealsStore meals;
  final SleepsStore sleeps;
  final RoutinesStore routines;
  final String childId;

  @override
  ConsumerState<ChildScreen> createState() => _ChildScreenState();
}

class _ChildScreenState extends ConsumerState<ChildScreen> {
  int? _seen;
  var _reactions = 0;

  /// Shown one at a time: the new stage first (the hatching before the others), then each accessory
  /// unlocked by increasing threshold. `rise` numbers the rise of the total that brought it, so the
  /// same one celebrated twice in a row is shown twice.
  final _celebrations = <({int rise, Stage? stage, Accessory? accessory})>[];

  (Child, int)? get _child => switch (widget.store.state) {
    final ChildrenReady ready => switch (ready.children.where((c) => c.id == widget.childId)) {
      final found when found.isNotEmpty => (found.first, ready.totalOf(found.first)),
      _ => null,
    },
    _ => null,
  };

  late final ChildMissions _missions;
  late final ChildCare _care;
  late final ChildRoutines _routines;

  /// The mission bursting when last heard of: a new burst makes the creature dance.
  String? _bursting;

  /// The routine finishing when last heard of: a new one makes the creature dance.
  String? _finishing;

  @override
  void initState() {
    super.initState();
    _missions = ChildMissions(
      store: widget.missions,
      childId: widget.childId,
      clock: ref.read(clockProvider),
      onEarned: _gave,
    )..addListener(_followMissions);
    _care = ChildCare(
      meals: widget.meals,
      sleeps: widget.sleeps,
      childId: widget.childId,
      firstName: () => _child?.$1.firstName ?? '',
      clock: ref.read(clockProvider),
      total: () => _child?.$2 ?? 0,
      onEarned: _gave,
      play: _play,
    )..addListener(_followCare);
    _routines = ChildRoutines(
      store: widget.routines,
      childId: widget.childId,
      clock: ref.read(clockProvider),
      onEarned: _gave,
    )..addListener(_followRoutines);
    _seen = _child?.$2;
    widget.store.addListener(_follow);
  }

  @override
  void dispose() {
    widget.store.removeListener(_follow);
    _missions.dispose();
    _care.dispose();
    _routines.dispose();
    super.dispose();
  }

  /// While a mission's bubble bursts, the total shown waits: its points come once the confetti
  /// have flown.
  int? _shownTotal() => switch (_child) {
    (_, final total) => _held(total),
    null => null,
  };

  /// The total shown: while a mission bursts, a routine's stars fly or a care plays, it waits where
  /// it was before them.
  int _held(int total) => [
    ?_missions.burst?.totalBefore,
    ?_routines.finish?.totalBefore,
    ?_care.hold?.totalBefore,
    total,
  ].reduce(math.min);

  void _followCare() => _follow();

  void _followRoutines() {
    final finishing = _routines.finish?.routineId;
    if (finishing != null && finishing != _finishing) {
      _play(Sound.success);
      setState(() => _reactions++);
    }
    _finishing = finishing;
    _follow();
  }

  void _followMissions() {
    final bursting = _missions.burst?.mission.id;
    if (bursting != null && bursting != _bursting) {
      _play(Sound.success);
      setState(() => _reactions++);
    }
    _bursting = bursting;
    _follow();
  }

  void _follow() {
    final total = _shownTotal();
    if (total == null) return;
    final seen = _seen;
    _seen = total;
    if (seen == null || total <= seen) return;
    final before = _celebrations.length;
    setState(() {
      _reactions++;
      _celebrations.addAll([
        for (final stage in stagesToCelebrate(seen, total))
          (rise: _reactions, stage: stage, accessory: null),
        for (final accessory in accessoriesCrossed(seen, total))
          (rise: _reactions, stage: null, accessory: accessory),
      ]);
    });
    // A celebration wakes the creature up.
    if (_celebrations.length > before) _care.wake();
    if (before == 0) _playCelebration();
  }

  void _play(Sound sound) => ref.read(soundPlayerProvider).play(sound);

  /// The sound of the celebration showing: a fanfare for a stage, a chime for an accessory.
  void _playCelebration() {
    final celebration = _celebrations.firstOrNull;
    if (celebration == null) return;
    _play(celebration.stage != null ? Sound.evolution : Sound.accessory);
  }

  /// What the care says under the scene: full, or why a care failed.
  List<Widget> _careNotes(BuildContext context, bool night) => [
    if (_care.mealsFailed) ...[
      const SizedBox(height: 8),
      const ErrorText("Les repas n'ont pas pu être lus."),
      Center(
        child: LinkButton(label: 'Réessayer', onPressed: _care.retryMeals),
      ),
    ] else if (_care.full && !night) ...[
      const SizedBox(height: 8),
      Text(
        fullHint,
        key: const Key('full'),
        textAlign: TextAlign.center,
        style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
      ),
    ],
    for (final error in [?_care.feedError, ?_care.cleanError, ?_care.sleepError]) ...[
      const SizedBox(height: 8),
      ErrorText(error),
    ],
  ];

  void _closeCelebration() {
    setState(() => _celebrations.removeAt(0));
    _playCelebration();
  }

  Future<void> _give(Child child) async {
    final gift = await showGivePointsSheet(
      context,
      color: CreatureColors(child.palette).body,
      give: (gift) => ref.read(pointsRepositoryProvider).givePoints(child.id, gift),
    );
    // The new total makes the creature react, as for points given on the other phone.
    if (gift != null) _gave(gift.points);
  }

  /// Points given on this phone: a light vibration, unless the phone turns them off, and the new
  /// total.
  void _gave(int points) {
    HapticFeedback.lightImpact();
    widget.store.gave(widget.childId, points);
  }

  void _openHistory(Child child) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => HistoryScreen(store: widget.store, childId: child.id),
    ),
  );

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([
      widget.store,
      _missions,
      _care,
      _routines,
      ref.watch(wardrobeSeenProvider),
    ]),
    builder: (context, _) => switch ((widget.store.state, _child)) {
      (_, (final child, final total)) => _night(child, total),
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

  /// Asleep, the screen turns to night (an egg never sleeps, and a celebration wakes it).
  Widget _night(Child child, int total) {
    final hatched = !identical(progressFor(total).stage, stages.first);
    final night = hatched && _care.asleep && _celebrations.isEmpty;
    if (!night) return _screen(context, child, _held(total), night: false);
    // The screen reads its colours under the night theme.
    return Theme(
      data: ecloTheme(tones: EcloTones.night),
      child: Builder(builder: (context) => _screen(context, child, _held(total), night: true)),
    );
  }

  Widget _screen(BuildContext context, Child child, int total, {required bool night}) {
    final text = Theme.of(context).textTheme;
    final colors = CreatureColors(child.palette);
    final progress = progressFor(total);
    final next = progress.next;
    // The egg stays on screen until its hatching has been shown: the baby is a surprise.
    final hatching = _celebrations.any((c) => identical(c.stage, stages[1]));
    final stage = hatching ? stages.first : progress.stage;
    final gauge = giftGauge(total);
    // The nearest first: the next gift of the stage, then the next stage, or every gift earned.
    final lines = [
      if (gauge.pointsToGift case final points?) 'Encore ${pointsText(points)} avant un cadeau',
      if (next != null)
        'Encore ${pointsText(progress.pointsToNext)} avant ${next.label}'
      else if (gauge.pointsToGift == null)
        'Tous les cadeaux sont gagnés !',
    ];
    final secondary = text.bodyMedium?.copyWith(
      fontWeight: FontWeight.w700,
      color: EcloTones.of(context).foreground.withValues(alpha: 0.7),
    );
    final worn = [for (final accessory in wornAccessories(child.accessories, total)) accessory.id];
    final unlocked = unlockedAccessories(total).length;
    final seen = ref.read(wardrobeSeenProvider);
    final news = seen.loaded && hasNewAccessories(unlocked, seen.seen(child.id));
    final celebration = _celebrations.firstOrNull;
    final shown = _missions.shown;
    final running = _missions.running;
    final routines = _routines.shown;
    final unfolded = _routines.unfolded;
    return Stack(
      children: [
        Scaffold(
          appBar: AppBar(
            backgroundColor: Colors.transparent,
            systemOverlayStyle: night ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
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
                    decoration: BoxDecoration(
                      color: EcloTones.of(context).surface,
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
                // The scene: a fixed height, whatever shows in it. The creature takes the room left
                // under the bubble of its mission.
                SizedBox(
                  height: 300,
                  child: Stack(
                    children: [
                      if (night)
                        const Positioned(top: 0, left: 0, right: 0, height: 100, child: NightSky()),
                      Column(
                        children: [
                          if (shown != null) ...[
                            MissionBubble(
                              key: ValueKey(shown.id),
                              mission: shown,
                              now: _missions.now,
                              color: colors.body,
                              bursting: _missions.burst != null,
                            ),
                            const _Thought(),
                          ],
                          Expanded(
                            child: Center(
                              child: Creature(
                                species: child.species,
                                stage: stage,
                                palette: child.palette,
                                cracked: hatching || isAboutToHatch(total),
                                interactive: true,
                                onTouch: () => _play(Sound.tap),
                                reactions: _reactions,
                                accessories: worn,
                                asleep: night ? child.firstName : null,
                                meals: _care.eaten,
                              ),
                            ),
                          ),
                        ],
                      ),
                      // An egg needs no care, nor a creature while it hatches.
                      if (!identical(stage, stages.first)) ...[
                        Positioned.fill(
                          child: Poops(poops: _care.poops, onClean: _care.clean),
                        ),
                        Positioned(
                          top: shown == null ? 300 * 0.18 : 300 * 0.36,
                          left: 0,
                          right: 0,
                          child: CareRow(
                            ready: _care.mealsReady,
                            failed: _care.mealsFailed,
                            full: _care.full,
                            busy: _care.feeding,
                            onFeed: _care.feed,
                            asleep: night,
                            sleepReady: _care.sleepReady,
                            onSleep: _care.toggleSleep,
                          ),
                        ),
                      ],
                      if (_care.hold case final hold?)
                        Positioned(
                          top: shown == null ? 40 : 110,
                          left: 0,
                          right: 0,
                          child: Center(
                            child: CarePoints(key: ValueKey(hold.key), points: hold.points),
                          ),
                        ),
                      if (_care.said case final said?)
                        Semantics(
                          key: ValueKey(said.key),
                          liveRegion: true,
                          label: said.text,
                          child: const SizedBox.shrink(),
                        ),
                    ],
                  ),
                ),
                if (!identical(stage, stages.first)) ..._careNotes(context, night),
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
                              hatching ? '' : lines.first,
                              key: const Key('remaining'),
                              textAlign: TextAlign.end,
                              style: secondary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      GiftGaugeBar(
                        ratio: hatching ? 1 : gauge.ratio,
                        colors: colors,
                        gifts: hatching ? const [] : gauge.gifts,
                        label: next == null ? 'Progression' : 'Progression vers ${next.label}',
                        value: hatching ? null : lines.join(', '),
                      ),
                      if (!hatching && lines.length > 1) ...[
                        const SizedBox(height: 8),
                        Text(
                          lines[1],
                          key: const Key('next-stage'),
                          textAlign: TextAlign.end,
                          style: secondary,
                        ),
                      ],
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
                if (_missions.notice case final notice?) ...[
                  ErrorText(notice),
                  const SizedBox(height: 8),
                ],
                if (widget.missions.state case MissionsFailed()) ...[
                  ErrorText("Les missions n'ont pas pu être lues."),
                  Center(
                    child: LinkButton(label: 'Réessayer', onPressed: widget.missions.retry),
                  ),
                ],
                if (widget.routines.state case RoutinesFailed()) ...[
                  ErrorText("Les routines n'ont pas pu être lues."),
                  Center(
                    child: LinkButton(label: 'Réessayer', onPressed: widget.routines.retry),
                  ),
                ],
                if (shown != null)
                  MissionCard(
                    key: ValueKey(shown.id),
                    mission: shown,
                    now: _missions.now,
                    busy: _missions.busy,
                    bursting: _missions.burst != null,
                    error: _missions.error,
                    canRelaunch: _missions.canLaunch,
                    onComplete: () => _missions.complete(total),
                    onWithdraw: _missions.withdraw,
                    onRelaunch: _missions.relaunch,
                  ),
                // Then the routines going on (US-50): one unfolded, and the finished ones.
                for (final (:routine, :ticked) in routines)
                  Padding(
                    key: ValueKey(routine.id),
                    padding: EdgeInsets.only(
                      top: shown == null && routine == routines.first.routine ? 0 : 8,
                    ),
                    child: unfolded.contains(routine.id)
                        ? RoutineCard(
                            routine: routine,
                            firstName: child.firstName,
                            ticked: ticked,
                            onToggle: (index) => _routines.toggle(routine, index, total),
                            finishing: _routines.finish?.routineId == routine.id,
                            error: _routines.errorOf(routine.id),
                          )
                        : RoutineLine(
                            routine: routine,
                            ticked: ticked,
                            onUnfold: () => _routines.unfold(routine.id),
                            error: _routines.errorOf(routine.id),
                          ),
                  ),
                if (_missions.others case final others when others.isNotEmpty)
                  OtherMissions(missions: others, now: _missions.now, onShow: _missions.show),
                if (widget.missions.state is MissionsReady &&
                    widget.routines.state is RoutinesReady &&
                    shown == null &&
                    routines.isEmpty)
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: EcloTones.of(context).surface,
                      borderRadius: BorderRadius.all(Radius.circular(24)),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      child: Text(
                        'Rien en attente. Bravo ${child.firstName} !',
                        textAlign: TextAlign.center,
                        style: text.bodyLarge?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: EcloTones.of(context).foreground.withValues(alpha: 0.7),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          bottomNavigationBar: ActionBar(
            onGive: () => _give(child),
            dot: news,
            // The launch and wardrobe sheets keep their day colours, at night too: they open from
            // the screen's own context, above the night theme.
            onPrepare: () => showPrepareSheet(context, [
              PrepareItem(
                label: 'Lancer une mission',
                state: running > 0 ? runningCountText(running) : 'Aucune en cours',
                // Read first: until then, how many run is not known.
                blocked: switch (widget.missions.state) {
                  MissionsFailed() => "Les missions n'ont pas pu être lues.",
                  MissionsLoading() => 'Chargement…',
                  MissionsReady() when !_missions.canLaunch =>
                    "${runningCountText(running)} : c'est le maximum. Attends qu'une mission se termine.",
                  MissionsReady() => null,
                },
                onOpen: () => showLaunchMissionSheet(
                  this.context,
                  color: colors.body,
                  launch: _missions.launch,
                ),
              ),
              PrepareItem(
                label: 'Routines',
                state: switch (widget.routines.state) {
                  RoutinesReady() => todayRoutinesText(_routines.today),
                  RoutinesFailed() => "Les routines n'ont pas pu être lues.",
                  RoutinesLoading() => 'Chargement…',
                },
                blocked: null,
                onOpen: () => showRoutinesSheet(
                  this.context,
                  store: widget.routines,
                  childId: child.id,
                  firstName: child.firstName,
                  color: colors.body,
                ),
              ),
              PrepareItem(
                label: 'Garde-robe',
                state: news
                    ? '${accessoriesCountText(unlocked)}, nouveau'
                    : accessoriesCountText(unlocked),
                blocked: unlocked == 0 ? 'Les accessoires arrivent avec les points' : null,
                dot: news,
                onOpen: () =>
                    showWardrobeSheet(this.context, store: widget.store, childId: child.id),
              ),
            ]),
          ),
        ),
        if (celebration != null)
          Positioned.fill(
            child: BlockSemantics(
              child: Material(
                type: MaterialType.transparency,
                child: switch (celebration) {
                  (:final rise, stage: final stage?, accessory: _) => EvolutionCelebration(
                    key: ValueKey((rise, stage.id)),
                    stage: stage,
                    species: child.species,
                    palette: child.palette,
                    accessories: worn,
                    onClose: _closeCelebration,
                  ),
                  (:final rise, stage: _, accessory: final accessory?) => AccessoryCelebration(
                    key: ValueKey((rise, accessory.id)),
                    accessory: accessory,
                    palette: child.palette,
                    onClose: _closeCelebration,
                  ),
                  _ => const SizedBox(),
                },
              ),
            ),
          ),
      ],
    );
  }
}

/// The thought rising from the creature to the bubble of its mission: two little round clouds.
class _Thought extends StatelessWidget {
  const _Thought();

  @override
  Widget build(BuildContext context) => const ExcludeSemantics(
    child: Padding(
      padding: EdgeInsets.only(top: 4),
      child: Column(children: [_Cloud(size: 12), SizedBox(height: 3), _Cloud(size: 7)]),
    ),
  );
}

class _Cloud extends StatelessWidget {
  const _Cloud({required this.size});
  final double size;

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: size,
    child: DecoratedBox(
      decoration: BoxDecoration(color: EcloTones.of(context).surface, shape: BoxShape.circle),
    ),
  );
}
