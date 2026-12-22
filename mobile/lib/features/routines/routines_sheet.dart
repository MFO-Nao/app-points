import 'package:material_ui/material_ui.dart';

import '../../components/routine/routine_icon.dart';
import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/result.dart';
import '../../data/routines_repository.dart';
import '../../domain/routine.dart';
import '../children/children_messages.dart' show dataMessages;
import '../points/points_slider.dart';
import 'routines_messages.dart';
import 'routines_store.dart';

/// Opens « Routines » for a child (US-44), on the list: their routines, to add, change or delete.
Future<void> showRoutinesSheet(
  BuildContext context, {
  required RoutinesStore store,
  required String childId,
  required String firstName,
  required Color color,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  backgroundColor: EcloColors.background,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
  ),
  builder: (_) => RoutinesSheet(store: store, childId: childId, firstName: firstName, color: color),
);

/// What the sheet shows: the list, a routine being written (a new one when null), or a deletion
/// to confirm.
sealed class _View {
  const _View();
}

final class _List extends _View {
  const _List();
}

final class _Form extends _View {
  const _Form(this.routine);
  final Routine? routine;
}

final class _Delete extends _View {
  const _Delete(this.routine);
  final Routine routine;
}

class RoutinesSheet extends StatefulWidget {
  const RoutinesSheet({
    super.key,
    required this.store,
    required this.childId,
    required this.firstName,
    required this.color,
  });

  final RoutinesStore store;
  final String childId;
  final String firstName;
  final Color color;

  @override
  State<RoutinesSheet> createState() => _RoutinesSheetState();
}

class _RoutinesSheetState extends State<RoutinesSheet> {
  _View _view = const _List();
  var _busy = false;
  String? _error;

  void _show(_View view) => setState(() {
    _error = null;
    _view = view;
  });

  Future<void> _save(RoutineDraft draft) async {
    final view = _view;
    if (view is! _Form || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final result = switch (view.routine) {
      final routine? => await widget.store.edit(routine.id, draft),
      null => await widget.store.add(widget.childId, draft),
    };
    if (!mounted) return;
    setState(() => _busy = false);
    switch (result) {
      case Ok():
        _show(const _List());
      case Failed(:final failure):
        setState(() => _error = saveMessage(failure, widget.firstName, maxRoutines));
    }
  }

  Future<void> _remove(Routine routine) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final result = await widget.store.remove(routine.id);
    if (!mounted) return;
    setState(() => _busy = false);
    switch (result) {
      case Ok():
        _show(const _List());
      case Failed(:final failure):
        setState(() => _error = deleteMessage(failure));
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final title = switch (_view) {
      _Form(routine: _?) => 'Modifier la routine',
      _Form() => 'Nouvelle routine',
      _ => 'Routines de ${widget.firstName}',
    };
    return PopScope(
      // While a routine is saved or deleted, the sheet waits for the answer.
      canPop: !_busy,
      child: Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Semantics(
                      header: true,
                      child: Text(
                        title,
                        style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Fermer',
                    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                    onPressed: _busy ? null : () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              switch (_view) {
                _List() => ListenableBuilder(listenable: widget.store, builder: (_, _) => _list()),
                _Form(:final routine) => Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    RoutineForm(
                      key: ValueKey(routine?.id),
                      routine: routine,
                      busy: _busy,
                      error: _error,
                      color: widget.color,
                      onSave: _save,
                    ),
                    const SizedBox(height: 8),
                    Center(
                      child: LinkButton(
                        label: 'Retour',
                        onPressed: _busy ? null : () => _show(const _List()),
                      ),
                    ),
                  ],
                ),
                _Delete(:final routine) => _delete(routine),
              },
            ],
          ),
        ),
      ),
    );
  }

  Widget _list() {
    final text = Theme.of(context).textTheme;
    final state = widget.store.state;
    final mine = widget.store.of(widget.childId);
    final full = mine.length >= maxRoutines;
    final faded = EcloColors.foreground.withValues(alpha: 0.7);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (state case RoutinesFailed(:final failure)) ...[
          ErrorText(dataMessages[failure]!),
          Center(
            child: LinkButton(label: 'Réessayer', onPressed: widget.store.retry),
          ),
          const SizedBox(height: 8),
        ],
        if (state is RoutinesReady && mine.isEmpty) ...[
          Text(
            'Pas encore de routine. Prépare les petites habitudes de ${widget.firstName}, elles '
            "apparaîtront sous sa créature à l'heure choisie.",
            textAlign: TextAlign.center,
            style: text.bodyLarge?.copyWith(color: faded),
          ),
          const SizedBox(height: 16),
        ],
        if (mine.isNotEmpty)
          Semantics(
            container: true,
            label: 'Routines',
            explicitChildNodes: true,
            child: Column(
              children: [
                for (final routine in mine)
                  Padding(padding: const EdgeInsets.only(bottom: 8), child: _item(routine)),
              ],
            ),
          ),
        const SizedBox(height: 8),
        Semantics(
          hint: full ? "$maxRoutines routines : c'est le maximum." : null,
          child: Opacity(
            opacity: full ? 0.5 : 1,
            child: PrimaryButton(
              label: 'Nouvelle routine',
              // Still focusable when full, so VoiceOver tells why it does nothing.
              onPressed: () {
                if (!full) _show(const _Form(null));
              },
            ),
          ),
        ),
        if (full) ...[
          const SizedBox(height: 8),
          Text(
            "$maxRoutines routines : c'est le maximum.",
            key: const Key('routines-full'),
            textAlign: TextAlign.center,
            style: text.bodyMedium?.copyWith(color: faded),
          ),
        ],
      ],
    );
  }

  Widget _item(Routine routine) {
    final text = Theme.of(context).textTheme;
    return Material(
      color: EcloColors.surface,
      borderRadius: BorderRadius.circular(16),
      clipBehavior: Clip.antiAlias,
      child: Row(
        children: [
          Expanded(
            child: Semantics(
              button: true,
              label: '${routine.name}, ${routineSummary(routine)}',
              excludeSemantics: true,
              onTap: () => _show(_Form(routine)),
              child: InkWell(
                onTap: () => _show(_Form(routine)),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Row(
                    children: [
                      SizedBox.square(
                        dimension: 48,
                        child: DecoratedBox(
                          decoration: const BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.all(Radius.circular(12)),
                          ),
                          child: Center(child: RoutineIcon(icon: routine.icon, size: 32)),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              routine.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w800),
                            ),
                            Text(
                              routineSummary(routine),
                              style: text.bodyMedium?.copyWith(
                                color: EcloColors.foreground.withValues(alpha: 0.7),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Text(
                        '›',
                        style: text.titleLarge?.copyWith(
                          fontWeight: FontWeight.w800,
                          color: EcloColors.foreground.withValues(alpha: 0.5),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: 'Supprimer ${routine.name}',
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            color: EcloColors.danger,
            onPressed: () => _show(_Delete(routine)),
            icon: const Icon(Icons.close),
          ),
        ],
      ),
    );
  }

  Widget _delete(Routine routine) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Supprimer « ${routine.name} » ?',
          textAlign: TextAlign.center,
          style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 8),
        Text(
          'Les points déjà gagnés avec cette routine restent à ${widget.firstName}.',
          textAlign: TextAlign.center,
          style: text.bodyLarge?.copyWith(color: EcloColors.foreground.withValues(alpha: 0.7)),
        ),
        if (_error case final error?) ...[const SizedBox(height: 16), ErrorText(error)],
        const SizedBox(height: 16),
        FilledButton(
          onPressed: _busy ? null : () => _remove(routine),
          style: FilledButton.styleFrom(
            backgroundColor: EcloColors.danger,
            foregroundColor: EcloColors.background,
            minimumSize: const Size.fromHeight(56),
            shape: const RoundedRectangleBorder(
              borderRadius: BorderRadius.all(Radius.circular(16)),
            ),
            textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
          ),
          child: Text(_busy ? 'Suppression…' : 'Supprimer'),
        ),
        const SizedBox(height: 8),
        Center(
          child: LinkButton(label: 'Annuler', onPressed: _busy ? null : () => _show(const _List())),
        ),
      ],
    );
  }
}

/// A routine's name, picture, things to do, days, hours and points, and « Enregistrer ».
class RoutineForm extends StatefulWidget {
  const RoutineForm({
    super.key,
    required this.routine,
    required this.busy,
    required this.error,
    required this.color,
    required this.onSave,
  });

  /// The routine to change, or none for a new one.
  final Routine? routine;
  final bool busy;

  /// Why the routine could not be saved, or null. What was typed stays, to try again.
  final String? error;
  final Color color;
  final ValueChanged<RoutineDraft> onSave;

  @override
  State<RoutineForm> createState() => _RoutineFormState();
}

/// A thing to do being typed, with its own field and focus, so removing one keeps the others.
class _Line {
  _Line(String text) : controller = TextEditingController(text: text);
  final TextEditingController controller;
  final focus = FocusNode();

  void dispose() {
    controller.dispose();
    focus.dispose();
  }
}

final _times = timeChoices();

class _RoutineFormState extends State<RoutineForm> {
  late final _name = TextEditingController(text: widget.routine?.name ?? '');
  final _nameFocus = FocusNode();
  final _dayFocus = FocusNode();
  final _startsFocus = FocusNode();
  late var _icon = widget.routine?.icon ?? routineIcons.first.id;
  late final _lines = [
    for (final task in widget.routine?.tasks ?? const ['']) _Line(task),
  ];
  late var _days = widget.routine?.days ?? everyDay;
  late var _starts = widget.routine?.startsMinutes ?? defaultRoutineStartMinutes;
  late var _ends = widget.routine?.endsMinutes ?? defaultRoutineEndMinutes;
  late var _points = widget.routine?.points ?? defaultPointsPerGift;

  // Nothing is said before the first attempt; then the messages follow what is typed.
  var _tried = false;

  @override
  void initState() {
    super.initState();
    _name.addListener(_retype);
    for (final line in _lines) {
      line.controller.addListener(_retype);
    }
  }

  void _retype() {
    if (_tried) setState(() {});
  }

  @override
  void dispose() {
    _name.dispose();
    _nameFocus.dispose();
    _dayFocus.dispose();
    _startsFocus.dispose();
    for (final line in _lines) {
      line.dispose();
    }
    super.dispose();
  }

  List<String> get _tasks => [for (final line in _lines) line.controller.text];

  void _addLine() => setState(() => _lines.add(_Line('')..controller.addListener(_retype)));

  void _removeLine(int index) => setState(() => _lines.removeAt(index).dispose());

  void _submit() {
    if (widget.busy) return;
    setState(() => _tried = true);
    final tasks = _tasks;
    if (tasks.length > maxRoutineTasks) return;
    // The first field that is wrong, to fix it at once.
    final badTask = tasks.indexWhere((task) => !isRoutineTask(task));
    final wrong = !isRoutineName(_name.text)
        ? _nameFocus
        : badTask >= 0
        ? _lines[badTask].focus
        : !isDays(_days)
        ? _dayFocus
        : !isWindow(_starts, _ends)
        ? _startsFocus
        : null;
    if (wrong != null) return wrong.requestFocus();
    widget.onSave(
      RoutineDraft(
        name: normalizeText(_name.text),
        icon: _icon,
        tasks: [for (final task in tasks) normalizeText(task)],
        points: _points,
        days: _days,
        startsMinutes: _starts,
        endsMinutes: _ends,
      ),
    );
  }

  InputDecoration _field({String? label, String? hint, String? error}) => InputDecoration(
    labelText: label,
    hintText: hint,
    errorText: error,
    errorMaxLines: 2,
    filled: true,
    fillColor: EcloColors.surface,
    border: const OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(16))),
  );

  Widget _legend(String label) => Padding(
    padding: const EdgeInsets.only(top: 20, bottom: 8),
    child: Semantics(
      header: true,
      child: Text(
        label,
        style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final busy = widget.busy;
    final tasks = _tasks;
    final tooMany = tasks.length > maxRoutineTasks;
    final timesError = _tried && !isWindow(_starts, _ends);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          key: const Key('routine-name'),
          controller: _name,
          focusNode: _nameFocus,
          readOnly: busy,
          textCapitalization: TextCapitalization.sentences,
          textInputAction: TextInputAction.next,
          decoration: _field(
            label: 'Nom',
            hint: 'Par exemple : routine du soir',
            error: _tried && !isRoutineName(_name.text)
                ? 'Écris le nom de la routine, en $routineNameMaxLength caractères au plus.'
                : null,
          ),
        ),
        _legend('Image'),
        GridView.count(
          crossAxisCount: 6,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          children: [for (final icon in routineIcons) _iconChoice(icon.id, icon.label, busy)],
        ),
        _legend('Gestes'),
        for (final (index, line) in _lines.indexed)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: TextField(
                    key: ObjectKey(line),
                    controller: line.controller,
                    focusNode: line.focus,
                    readOnly: busy,
                    textCapitalization: TextCapitalization.sentences,
                    textInputAction: TextInputAction.next,
                    decoration: _field(
                      label: 'Geste ${index + 1}',
                      hint: index == 0 ? 'Par exemple : se laver les dents' : null,
                      error: _tried && !isRoutineTask(line.controller.text)
                          ? 'Écris le geste, en $routineTaskMaxLength caractères au plus.'
                          : null,
                    ),
                  ),
                ),
                if (_lines.length > 1)
                  IconButton(
                    tooltip: 'Retirer le geste ${index + 1}',
                    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                    onPressed: busy ? null : () => _removeLine(index),
                    icon: const Icon(Icons.close),
                  ),
              ],
            ),
          ),
        if (tooMany) ErrorText('Retire des gestes : $maxRoutineTasks au plus.'),
        if (tasks.length < maxRoutineTasks)
          OutlinedButton(
            onPressed: busy ? null : _addLine,
            style: OutlinedButton.styleFrom(
              foregroundColor: EcloColors.foreground,
              minimumSize: const Size.fromHeight(48),
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.all(Radius.circular(16)),
              ),
              side: BorderSide(color: EcloColors.foreground.withValues(alpha: 0.3), width: 2),
              textStyle: const TextStyle(fontWeight: FontWeight.w700),
            ),
            child: const Text('+ Ajouter un geste'),
          ),
        _legend('Jours'),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [for (final (day, weekDay) in weekDays.indexed) _dayChoice(day, weekDay, busy)],
        ),
        if (_tried && !isDays(_days)) ...[
          const SizedBox(height: 8),
          const ErrorText('Choisis au moins un jour.'),
        ],
        _legend('Horaires'),
        Row(
          children: [
            const Text('De'),
            const SizedBox(width: 8),
            Expanded(
              child: _time(
                key: const Key('routine-starts'),
                label: 'Début',
                value: _starts,
                focus: _startsFocus,
                onChanged: busy ? null : (minutes) => setState(() => _starts = minutes),
              ),
            ),
            const SizedBox(width: 8),
            const Text('à'),
            const SizedBox(width: 8),
            Expanded(
              child: _time(
                key: const Key('routine-ends'),
                label: 'Fin',
                value: _ends,
                onChanged: busy ? null : (minutes) => setState(() => _ends = minutes),
              ),
            ),
          ],
        ),
        if (timesError) ...[
          const SizedBox(height: 8),
          const ErrorText('La routine finit après son début, le même jour.'),
        ],
        const SizedBox(height: 20),
        PointsSlider(
          points: _points,
          max: maxPointsPerGift,
          color: widget.color,
          onChanged: busy ? null : (points) => setState(() => _points = points),
        ),
        if (widget.error case final error?) ...[const SizedBox(height: 16), ErrorText(error)],
        const SizedBox(height: 24),
        PrimaryButton(
          label: busy ? 'Enregistrement…' : 'Enregistrer',
          onPressed: busy ? null : _submit,
        ),
      ],
    );
  }

  Widget _iconChoice(String id, String label, bool busy) {
    final selected = _icon == id;
    return Semantics(
      inMutuallyExclusiveGroup: true,
      checked: selected,
      label: label,
      excludeSemantics: true,
      onTap: busy ? null : () => setState(() => _icon = id),
      child: Material(
        color: selected ? EcloColors.foreground : EcloColors.surface,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          key: Key('routine-icon-$id'),
          borderRadius: BorderRadius.circular(16),
          onTap: busy ? null : () => setState(() => _icon = id),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
            child: Center(
              child: SizedBox.square(
                dimension: 36,
                child: DecoratedBox(
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.all(Radius.circular(10)),
                  ),
                  child: Center(child: RoutineIcon(icon: id, size: 26)),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _dayChoice(int day, ({String short, String label}) weekDay, bool busy) {
    final chosen = hasDay(_days, day);
    void toggle() => setState(() => _days = toggleDay(_days, day));
    return Semantics(
      checked: chosen,
      label: weekDay.label,
      excludeSemantics: true,
      onTap: busy ? null : toggle,
      child: Material(
        color: chosen ? EcloColors.foreground : EcloColors.surface,
        shape: const CircleBorder(),
        child: InkWell(
          key: Key('routine-day-$day'),
          focusNode: day == 0 ? _dayFocus : null,
          customBorder: const CircleBorder(),
          onTap: busy ? null : toggle,
          child: SizedBox.square(
            dimension: 44,
            child: Center(
              child: Text(
                weekDay.short,
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  color: chosen ? EcloColors.background : EcloColors.foreground,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _time({
    required Key key,
    required String label,
    required int value,
    required ValueChanged<int>? onChanged,
    FocusNode? focus,
  }) => DropdownButtonFormField<int>(
    key: key,
    initialValue: value,
    focusNode: focus,
    isExpanded: true,
    decoration: _field(label: label),
    menuMaxHeight: 320,
    onChanged: onChanged == null ? null : (minutes) => onChanged(minutes!),
    items: [
      for (final minutes in _times)
        DropdownMenuItem(value: minutes, child: Text(timeLabel(minutes))),
    ],
  );
}
