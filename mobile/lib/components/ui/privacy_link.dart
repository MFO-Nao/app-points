import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/links.dart';
import 'buttons.dart';

/// Opens a page of the web in the phone's browser; the tests listen instead.
final openPageProvider = Provider<Future<bool> Function(Uri page)>((ref) => launchUrl);

/// « Politique de confidentialité »: the stores ask for it inside the app too (ADR 0039).
class PrivacyLink extends ConsumerWidget {
  const PrivacyLink({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => LinkButton(
    label: 'Politique de confidentialité',
    onPressed: () => unawaited(ref.read(openPageProvider)(privacyPolicyUrl)),
  );
}
