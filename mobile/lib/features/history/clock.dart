import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The time now: the phone's clock, set by the tests to see the undo window close.
final clockProvider = Provider<DateTime Function()>((ref) => DateTime.now);
