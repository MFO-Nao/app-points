import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';

/// The actions under the thumb (ADR 0033), fixed at the bottom of the child's screen while it
/// scrolls: giving points first, and « ＋ » for what the parent prepares.
class ActionBar extends StatelessWidget {
  const ActionBar({super.key, required this.onGive, required this.onPrepare});

  final VoidCallback onGive;
  final VoidCallback onPrepare;

  @override
  Widget build(BuildContext context) {
    const shape = RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(16)));
    const label = TextStyle(fontSize: 18, fontWeight: FontWeight.w800);
    return ColoredBox(
      color: EcloColors.background,
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 16),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 0),
          child: Row(
            children: [
              Expanded(
                child: FilledButton(
                  onPressed: onGive,
                  style: FilledButton.styleFrom(
                    backgroundColor: EcloColors.foreground,
                    foregroundColor: EcloColors.background,
                    minimumSize: const Size.fromHeight(56),
                    shape: shape,
                    textStyle: label,
                  ),
                  child: const Text('Donner des points'),
                ),
              ),
              const SizedBox(width: 12),
              Semantics(
                label: 'Préparer : mission, routines, garde-robe',
                button: true,
                excludeSemantics: true,
                onTap: onPrepare,
                child: OutlinedButton(
                  onPressed: onPrepare,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: EcloColors.foreground,
                    minimumSize: const Size(56, 56),
                    padding: EdgeInsets.zero,
                    shape: shape,
                    side: const BorderSide(color: EcloColors.foreground, width: 2),
                    textStyle: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
                  ),
                  child: const Text('+'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// « ＋ » before missions, routines and the wardrobe come to the native app (US-60 to US-62).
Future<void> showPrepareSheet(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  useSafeArea: true,
  backgroundColor: EcloColors.background,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
  ),
  builder: (context) {
    final text = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 24, 24, 32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: Text(
              'Préparer',
              style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            "Les missions, les routines et la garde-robe arrivent bientôt dans l'app.",
            style: text.bodyLarge,
          ),
        ],
      ),
    );
  },
);
