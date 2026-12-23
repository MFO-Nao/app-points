import 'dart:ui';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';

/// Opens the phone's share sheet with [text]; [origin] is the button touched. The parent picks who
/// receives it, and can close the sheet: there is nothing to say then.
typedef ShareText = Future<void> Function(String text, Rect origin);

/// The phone's share sheet; the tests listen instead.
final shareTextProvider = Provider<ShareText>(
  (ref) =>
      (text, origin) =>
          SharePlus.instance.share(ShareParams(text: text, sharePositionOrigin: origin)),
);

/// What the other parent receives.
String familyInvitation(String code) => 'Rejoins notre famille sur Éclo avec le code $code.';
