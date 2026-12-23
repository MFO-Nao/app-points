import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../data/children_repository.dart';
import '../../data/family_repository.dart';
import '../../config/game.dart' show maxVisiblePoops, poopDelayMinutes;
import '../../data/meals_repository.dart';
import '../../data/missions_repository.dart';
import '../../data/routines_repository.dart';
import '../../data/sleeps_repository.dart';
import '../../domain/meal.dart';
import '../../domain/mission.dart';
import '../../domain/routine.dart';
import '../child/child_screen.dart';
import '../children/child_card.dart';
import '../children/children_messages.dart';
import '../children/children_store.dart';
import '../children/new_child_screen.dart';
import '../history/clock.dart';
import '../care/family_list.dart';
import '../care/meals_store.dart';
import '../care/sleeps_store.dart';
import '../missions/missions_store.dart';
import '../routines/routines_store.dart';
import '../settings/settings_screen.dart';

/// The app once in a family: the children with their creature and total, kept up to date with the
/// other phone, and a way to add one.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key, required this.family});

  final Family family;

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  late final _store = ChildrenStore(ref.read(childrenRepositoryProvider), widget.family.id)
    ..start();
  late final _missions = MissionsStore(ref.read(missionsRepositoryProvider), widget.family.id)
    ..start();
  late final _meals = MealsStore(ref.read(mealsRepositoryProvider), widget.family.id)..start();
  late final _sleeps = SleepsStore(ref.read(sleepsRepositoryProvider), widget.family.id)..start();
  late final _routines = RoutinesStore(ref.read(routinesRepositoryProvider), widget.family.id)
    ..start();

  // The count of missions running is read again with the time, as on the child's screen: a
  // mission over leaves it without anything else changing.
  late final Timer _ticker;
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(nowTick, (_) => setState(() {}));
    _lifecycle = AppLifecycleListener(onResume: () => setState(() {}));
  }

  @override
  void dispose() {
    _ticker.cancel();
    _lifecycle.dispose();
    _store.dispose();
    _missions.dispose();
    _meals.dispose();
    _sleeps.dispose();
    _routines.dispose();
    super.dispose();
  }

  /// The routine showing now for [childId], the soonest ending, with its progress: « Routine : 2/4 ».
  String? _routineOf(String childId) {
    final now = ref.read(clockProvider)();
    final first = showingRoutines(_routines.of(childId), now).firstOrNull;
    if (first == null) return null;
    final done = tickedIndexes(_routines.ticks, first, localDay(now)).length;
    return routineProgressText(done, first.tasks.length);
  }

  Future<void> _addChild() async {
    final child = await Navigator.of(context)
        .push(MaterialPageRoute<Child>(builder: (_) => const NewChildScreen()));
    if (child != null) _store.added(child);
  }

  void _open(Child child) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => ChildScreen(
        store: _store,
        missions: _missions,
        meals: _meals,
        sleeps: _sleeps,
        routines: _routines,
        childId: child.id,
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: Semantics(
          header: true,
          child: Text('Éclo', style: text.headlineLarge?.copyWith(fontWeight: FontWeight.w800)),
        ),
        actions: [
          IconButton(
            tooltip: 'Réglages',
            iconSize: 28,
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => SettingsScreen(family: widget.family, store: _store),
              ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: Listenable.merge([_store, _missions, _meals, _sleeps, _routines]),
          builder: (context, _) => switch (_store.state) {
            ChildrenLoading() => const Center(
              child: CircularProgressIndicator(semanticsLabel: 'Chargement'),
            ),
            ChildrenFailed(:final failure) => _Centered([
              ErrorText(dataMessages[failure]!),
              const SizedBox(height: 24),
              PrimaryButton(label: 'Réessayer', onPressed: _store.retry),
            ]),
            ChildrenReady(children: []) => _Centered([
              Text(
                'Ajoute ton premier enfant : il choisira la couleur de son œuf.',
                textAlign: TextAlign.center,
                style: text.titleMedium,
              ),
              const SizedBox(height: 24),
              PrimaryButton(label: 'Ajouter un enfant', onPressed: _addChild),
            ]),
            final ChildrenReady ready => RefreshIndicator(
              onRefresh: _store.refresh,
              // At most 20 children (a database limit): all built at once, the button below them too.
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Semantics(
                      label: 'Enfants',
                      container: true,
                      explicitChildNodes: true,
                      child: GridView.count(
                        crossAxisCount: 2,
                        mainAxisSpacing: 16,
                        crossAxisSpacing: 16,
                        childAspectRatio: 0.62,
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        children: [
                          for (final child in ready.children)
                            ChildCard(
                              child: child,
                              total: ready.totalOf(child),
                              onTap: () => _open(child),
                              missions: switch (_missions.state) {
                                final MissionsReady missions => runningMissions(
                                  missions.of(child.id),
                                  ref.read(clockProvider)(),
                                ).length,
                                _ => 0,
                              },
                              poop:
                                  _meals.state is ListReady<Meal> &&
                                  visiblePoops(
                                    _meals.of(child.id),
                                    child.id,
                                    ref.read(clockProvider)(),
                                    poopDelayMinutes,
                                    maxVisiblePoops,
                                  ).isNotEmpty,
                              asleep: _sleeps.asleep(child.id),
                              routine: _routineOf(child.id),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                    Center(
                      child: SecondaryButton(label: 'Ajouter un enfant', onPressed: _addChild),
                    ),
                  ],
                ),
              ),
            ),
          },
        ),
      ),
    );
  }
}

class _Centered extends StatelessWidget {
  const _Centered(this.children);
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(mainAxisSize: MainAxisSize.min, children: children),
    ),
  );
}
