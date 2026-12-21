import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../data/children_repository.dart';
import '../../data/result.dart';

// The family's children and their totals, kept up to date: read on opening, read again when the
// other phone changes something, when the connection or the app comes back (ADR 0008, 0025).

sealed class ChildrenState {
  const ChildrenState();
}

final class ChildrenLoading extends ChildrenState {
  const ChildrenLoading();
}

final class ChildrenReady extends ChildrenState {
  const ChildrenReady(this.children, this.totals);
  final List<Child> children;
  final Map<String, int> totals;

  /// A child's total: 0 until they get points.
  int totalOf(Child child) => totals[child.id] ?? 0;
}

final class ChildrenFailed extends ChildrenState {
  const ChildrenFailed(this.failure);
  final DataFailure failure;
}

class ChildrenStore extends ChangeNotifier {
  ChildrenStore(this._repository, this.familyId);

  final ChildrenRepository _repository;
  final String familyId;
  ChildrenState _state = const ChildrenLoading();
  void Function()? _stopWatching;
  AppLifecycleListener? _lifecycle;
  Future<void>? _reading;
  var _readAgain = false;
  var _disposed = false;

  ChildrenState get state => _state;

  void _set(ChildrenState state) {
    if (_disposed) return;
    _state = state;
    notifyListeners();
  }

  /// Reads the children, then follows the changes made elsewhere.
  void start() {
    _read(silent: false);
    _stopWatching = _repository.watchFamily(familyId, refresh);
    _lifecycle = AppLifecycleListener(onResume: refresh);
  }

  /// Reads again, keeping what shows if the read fails.
  Future<void> refresh() => _read(silent: true);

  /// Reads again from scratch, after a failure.
  Future<void> retry() {
    _set(const ChildrenLoading());
    return _read(silent: false);
  }

  /// One read at a time: a change heard during a read leads to one more read after it.
  Future<void> _read({required bool silent}) {
    if (_reading != null) {
      _readAgain = true;
      return _reading!;
    }
    return _reading = () async {
      do {
        // Not before the outfits are saved: the answer could still hold the old ones.
        while (_saves > 0) {
          await _saving;
        }
        _readAgain = false;
        final (children, totals) = await (
          _repository.listChildren(),
          _repository.listTotals(),
        ).wait;
        if (_readAgain) continue;
        switch ((children, totals)) {
          case (Ok(value: final children), Ok(value: final totals)):
            _set(ChildrenReady(children, totals));
          case (Failed(:final failure), _) || (_, Failed(:final failure)):
            if (!(silent && _state is ChildrenReady)) _set(ChildrenFailed(failure));
        }
      } while (_readAgain);
      _reading = null;
    }();
  }

  /// A child just added on this phone, shown at once; with no list shown, the list is read again.
  void added(Child child) {
    switch (_state) {
      case ChildrenReady(:final children, :final totals):
        if (!children.any((other) => other.id == child.id)) {
          _set(ChildrenReady([...children, child], totals));
        }
      case ChildrenLoading() || ChildrenFailed():
        unawaited(retry());
    }
  }

  /// Points just given on this phone, counted at once: the read that follows gives the same total.
  /// A read sent before them would not count them: it is read again, so an older read never hides
  /// newer points.
  void gave(String childId, int points) {
    if (_reading != null) _readAgain = true;
    if (_state case ChildrenReady(:final children, :final totals)) {
      _set(ChildrenReady(children, {...totals, childId: (totals[childId] ?? 0) + points}));
    }
  }

  /// A point just undone on this phone, taken off at once, as [gave] counts a gift.
  void undid(String childId, int points) {
    if (_reading != null) _readAgain = true;
    if (_state case ChildrenReady(:final children, :final totals)) {
      final total = (totals[childId] ?? 0) - points;
      _set(ChildrenReady(children, {...totals, childId: total < 0 ? 0 : total}));
    }
  }

  /// The outfits being saved, one after the other.
  Future<void> _saving = Future.value();
  var _saves = 0;

  /// Puts [accessories] on [childId] at once, and saves them. If saving fails, the previous outfit
  /// comes back and the failure is returned, for the wardrobe to explain.
  Future<DataFailure?> dress(String childId, List<String> accessories) async {
    if (_reading != null) _readAgain = true;
    final before = _outfitOf(childId);
    if (before == null) return null;
    _setOutfit(childId, accessories);
    // Saved one after the other, so the database keeps the last outfit shown, as the web app.
    _saves++;
    final saved = _saving.then((_) => _repository.dress(childId, accessories));
    _saving = saved;
    final result = await saved;
    _saves--;
    if (result case Failed(:final failure)) {
      // Only if nothing newer was put on meanwhile.
      if (identical(_outfitOf(childId), accessories)) _setOutfit(childId, before);
      return failure;
    }
    return null;
  }

  List<String>? _outfitOf(String childId) => switch (_state) {
    ChildrenReady(:final children) =>
      children.where((c) => c.id == childId).firstOrNull?.accessories,
    _ => null,
  };

  void _setOutfit(String childId, List<String> accessories) {
    if (_state case ChildrenReady(:final children, :final totals)) {
      _set(
        ChildrenReady([
          for (final child in children) child.id == childId ? child.dressed(accessories) : child,
        ], totals),
      );
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _stopWatching?.call();
    _lifecycle?.dispose();
    super.dispose();
  }
}
