import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart';
import '../../data/points_repository.dart';
import '../../data/result.dart';
import '../../domain/history.dart';
import '../../domain/undo.dart';
import '../children/children_messages.dart';
import '../children/children_store.dart';
import '../points/points_messages.dart';
import 'clock.dart';

sealed class _History {
  const _History();
}

final class _Loading extends _History {
  const _Loading();
}

final class _Failed extends _History {
  const _Failed(this.failure);
  final DataFailure failure;
}

final class _Ready extends _History {
  const _Ready(this.entries, {required this.hasMore});
  final List<HistoryEntry> entries;
  final bool hasMore;
}

/// A child's points, newest first (ADR 0011): why, when and by whom. A point this parent just gave
/// by mistake can be undone for a few minutes. The list is read again whenever the child's total
/// moves, here or on the other phone.
class HistoryScreen extends ConsumerStatefulWidget {
  const HistoryScreen({super.key, required this.store, required this.childId});

  final ChildrenStore store;
  final String childId;

  @override
  ConsumerState<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends ConsumerState<HistoryScreen> {
  _History _history = const _Loading();
  var _pages = 1;
  late DateTime _now;
  String? _undoing;
  String? _undoError;
  int? _total;
  Timer? _expiry;

  /// Only the latest read is shown, so a slow older answer never replaces a newer one.
  var _latest = 0;

  PointsRepository get _repository => ref.read(pointsRepositoryProvider);
  DateTime Function() get _clock => ref.read(clockProvider);

  int? get _childTotal => switch (widget.store.state) {
    final ChildrenReady ready => switch (ready.children.where((c) => c.id == widget.childId)) {
      final found when found.isNotEmpty => ready.totalOf(found.first),
      _ => null,
    },
    _ => null,
  };

  @override
  void initState() {
    super.initState();
    _now = _clock();
    _total = _childTotal;
    widget.store.addListener(_follow);
    unawaited(_load(silent: false));
  }

  @override
  void dispose() {
    widget.store.removeListener(_follow);
    _expiry?.cancel();
    super.dispose();
  }

  /// Points given or undone, here or on the other phone: the list is read again.
  void _follow() {
    final total = _childTotal;
    if (total == null || total == _total) return;
    _total = total;
    unawaited(_load(silent: true));
  }

  Future<void> _load({required bool silent}) async {
    final request = ++_latest;
    final entries = <HistoryEntry>[];
    var hasMore = false;
    for (var page = 0; page < _pages; page++) {
      final result = await _repository.listHistory(widget.childId, page);
      if (!mounted || request != _latest) return;
      switch (result) {
        case Failed(:final failure):
          // A background read that fails keeps the list on screen.
          if (!(silent && _history is _Ready)) setState(() => _history = _Failed(failure));
          return;
        case Ok(value: final value):
          entries.addAll(value.entries);
          hasMore = value.hasMore;
      }
      if (!hasMore) break;
    }
    _show(_Ready(entries, hasMore: hasMore));
  }

  void _show(_Ready history) {
    setState(() {
      _now = _clock();
      _history = history;
    });
    _planExpiry();
  }

  /// Only the parent who gave a point may undo it, within the window (the database checks it too).
  bool _showsUndo(HistoryEntry entry) =>
      entry.by == Giver.me &&
      isUndoableKind(entry.categoryId) &&
      canUndo(entry.givenAt, _now, undoWindowMinutes);

  /// The « Annuler » buttons go away by themselves once their window is over.
  void _planExpiry() {
    _expiry?.cancel();
    final history = _history;
    if (history is! _Ready) return;
    final now = _clock();
    final left = [
      for (final entry in history.entries)
        if (_showsUndo(entry)) undoTimeLeft(entry.givenAt, now, undoWindowMinutes),
    ];
    if (left.isEmpty) return;
    final soonest = left.reduce((a, b) => a < b ? a : b);
    _expiry = Timer(soonest + const Duration(milliseconds: 50), () {
      if (!mounted) return;
      setState(() => _now = _clock());
      _planExpiry();
    });
  }

  void _showMore() {
    setState(() => _pages++);
    unawaited(_load(silent: true));
  }

  void _retry() {
    setState(() => _history = const _Loading());
    unawaited(_load(silent: false));
  }

  Future<void> _undo(HistoryEntry entry) async {
    setState(() {
      _undoing = entry.id;
      _undoError = null;
    });
    final result = await _repository.undoPoint(entry.id);
    if (!mounted) return;
    switch (result) {
      case Failed(:final failure):
        setState(() {
          _undoing = null;
          _undoError = undoMessages[failure];
          if (failure == UndoFailure.tooLate) _now = _clock();
        });
      case Ok():
        final history = _history;
        setState(() {
          _undoing = null;
          if (history is _Ready) {
            _history = _Ready([
              for (final other in history.entries)
                if (other.id != entry.id) other,
            ], hasMore: history.hasMore);
          }
        });
        // The total goes down at once, on this screen and the child's.
        widget.store.undid(widget.childId, entry.points);
    }
    _planExpiry();
  }

  String? get _firstName => switch (widget.store.state) {
    final ChildrenReady ready => switch (ready.children.where((c) => c.id == widget.childId)) {
      final found when found.isNotEmpty => found.first.firstName,
      _ => null,
    },
    _ => null,
  };

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final firstName = _firstName;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        titleSpacing: 0,
        title: Semantics(
          header: true,
          child: Text(
            firstName == null ? 'Historique' : 'Historique de $firstName',
            style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
          ),
        ),
      ),
      body: SafeArea(
        top: false,
        child: switch (_history) {
          _Loading() => const Center(
            child: CircularProgressIndicator(semanticsLabel: 'Chargement'),
          ),
          _Failed(:final failure) => Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ErrorText(dataMessages[failure]!),
                  const SizedBox(height: 24),
                  PrimaryButton(label: 'Réessayer', onPressed: _retry),
                ],
              ),
            ),
          ),
          _Ready(:final entries, :final hasMore) => ListView(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
            children: [
              if (_undoError case final error?) ...[ErrorText(error), const SizedBox(height: 16)],
              if (entries.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 48),
                  child: Text(
                    firstName == null
                        ? 'Pas encore de points.'
                        : 'Pas encore de points pour $firstName.',
                    textAlign: TextAlign.center,
                    style: text.titleMedium,
                  ),
                ),
              for (final entry in entries) ...[
                _HistoryItem(
                  key: ValueKey(entry.id),
                  entry: entry,
                  now: _now,
                  undoable: _showsUndo(entry),
                  undoing: _undoing == entry.id,
                  onUndo: () => _undo(entry),
                ),
                const SizedBox(height: 12),
              ],
              if (hasMore)
                Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 240),
                    child: SecondaryButton(label: 'Voir plus', onPressed: _showMore),
                  ),
                ),
            ],
          ),
        },
      ),
    );
  }
}

/// One point of a child's history: what, when, who gave it, and how many.
class _HistoryItem extends StatelessWidget {
  const _HistoryItem({
    super.key,
    required this.entry,
    required this.now,
    required this.undoable,
    required this.undoing,
    required this.onUndo,
  });

  final HistoryEntry entry;
  final DateTime now;

  /// Shows « Annuler »: the point is this parent's and still within the undo window.
  final bool undoable;
  final bool undoing;
  final VoidCallback onUndo;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final label = reasonLabel(entry.reason, entry.categoryId);
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: EcloColors.surface,
        borderRadius: BorderRadius.all(Radius.circular(16)),
      ),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 64),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              Expanded(
                child: Semantics(
                  container: true,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(label, style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w700)),
                      Text(
                        '${givenAtLabel(entry.givenAt, now)} · ${giverLabels[entry.by]}',
                        style: text.bodyMedium?.copyWith(
                          color: EcloColors.foreground.withValues(alpha: 0.7),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Text(
                '+${entry.points}',
                style: text.titleLarge?.copyWith(fontWeight: FontWeight.w800),
              ),
              if (undoable) ...[
                const SizedBox(width: 12),
                OutlinedButton(
                  onPressed: undoing ? null : onUndo,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: EcloColors.foreground,
                    minimumSize: const Size(48, 48),
                    shape: const StadiumBorder(),
                    side: const BorderSide(color: EcloColors.foreground, width: 2),
                    textStyle: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  child: Text('Annuler', semanticsLabel: 'Annuler $label, +${entry.points}'),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
