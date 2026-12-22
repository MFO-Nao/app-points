import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../data/children_repository.dart' show DataFailure;
import '../../data/result.dart';

sealed class ListState<T> {
  const ListState();
}

final class ListLoading<T> extends ListState<T> {
  const ListLoading();
}

final class ListFailed<T> extends ListState<T> {
  const ListFailed(this.failure);
  final DataFailure failure;
}

final class ListReady<T> extends ListState<T> {
  const ListReady(this.items);
  final List<T> items;
}

/// Changes often come in bursts: the list is read once after the last one.
const listRefreshDelay = Duration(milliseconds: 300);

/// A list of the family's, kept in step with the database, the changes made here and the other
/// parent's phone, as the web app's meals and sleeps stores: read once, read again after a burst of
/// changes elsewhere or when the app comes back, and changed at once by what is done here.
abstract class FamilyList<T> extends ChangeNotifier {
  FamilyList(this.familyId);

  final String familyId;
  ListState<T> _state = const ListLoading();
  void Function()? _stopWatching;
  AppLifecycleListener? _lifecycle;
  Timer? _timer;
  var _disposed = false;

  // Each read and each change made here gets a number: an answer is only shown if nothing happened
  // since its request left, so an older read never undoes a change just made.
  var _latest = 0;

  ListState<T> get state => _state;

  /// The items, when they are read.
  List<T>? get items => switch (_state) {
    ListReady(:final items) => items,
    _ => null,
  };

  /// Reads the list from the database.
  @protected
  Future<Result<List<T>, DataFailure>> fetch();

  /// Follows the changes made on any phone; returns how to stop.
  @protected
  void Function() watch(void Function() onChange);

  void _set(ListState<T> state) {
    if (_disposed) return;
    _state = state;
    notifyListeners();
  }

  /// Reads the list, then follows the changes made elsewhere.
  void start() {
    unawaited(read(silent: false));
    _stopWatching = watch(changed);
    _lifecycle = AppLifecycleListener(onResume: changed);
  }

  /// Reads the list again, showing it as loading, after a failure.
  void retry() {
    _set(const ListLoading());
    unawaited(read(silent: false));
  }

  /// The list may have changed: read it again, once a burst of changes is over.
  void changed() {
    _timer?.cancel();
    _timer = Timer(listRefreshDelay, () => unawaited(read(silent: true)));
  }

  /// Reads the list; [silent] keeps it on screen if the read fails.
  @protected
  Future<void> read({required bool silent}) async {
    final request = ++_latest;
    final result = await fetch();
    if (request != _latest) return;
    switch (result) {
      case Ok(value: final items):
        _set(ListReady(items));
      case Failed(:final failure):
        // A background read that fails keeps the list on screen: the next change tries again.
        if (!(silent && _state is ListReady<T>)) _set(ListFailed(failure));
    }
  }

  /// Changes the list on screen, when it is there; a read on its way then shows nothing.
  @protected
  void update(List<T> Function(List<T> items) change) {
    _latest++;
    if (_state case ListReady(:final items)) _set(ListReady(change(items)));
  }

  @override
  void dispose() {
    _disposed = true;
    _timer?.cancel();
    _stopWatching?.call();
    _lifecycle?.dispose();
    super.dispose();
  }
}
