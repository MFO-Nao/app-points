import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The time now: the phone's clock, set by the tests to see the undo window close.
/// How often a time shown to the minute is read again: missions left, missions running.
const nowTick = Duration(seconds: 10);

final clockProvider = Provider<DateTime Function()>((ref) => DateTime.now);
