import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/links.dart';
import 'buttons.dart';

/// Opens a page of the web in the phone's browser; the tests listen instead.
final openPageProvider = Provider<Future<bool> Function(Uri page)>((ref) => launchUrl);

/// « Politique de confidentialité »: the stores ask for it inside the app too (ADR 0039).
class PrivacyLink extends ConsumerWidget {
  const PrivacyLink({super.key});

  Future<void> _open(BuildContext context, WidgetRef ref) async {
    var opened = false;
    try {
      opened = await ref.read(openPageProvider)(privacyPolicyUrl);
    } catch (_) {
      // No browser on this phone: the address is shown instead.
    }
    if (opened || !context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Ouvre cette page : ${privacyPolicyUrl.host}${privacyPolicyUrl.path}'),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) =>
      LinkButton(label: 'Politique de confidentialité', onPressed: () => _open(context, ref));
}
