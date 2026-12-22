import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../data/account_repository.dart';
import '../children/children_store.dart';
import 'confirm_form.dart';
import 'account_page.dart';

/// « Remettre à zéro » (ADR 0019): erases every child of the family, to start the game over. The
/// account and the family stay.
class ResetScreen extends ConsumerStatefulWidget {
  const ResetScreen({super.key, required this.store});

  /// The children shown at home, read again once erased.
  final ChildrenStore store;

  @override
  ConsumerState<ResetScreen> createState() => _ResetScreenState();
}

class _ResetScreenState extends ConsumerState<ResetScreen> with FreshRead<ResetScreen> {
  var _done = false;

  @override
  bool get withChildren => true;

  @override
  Widget build(BuildContext context) {
    const title = 'Remettre à zéro';
    if (_done) {
      return AccountPage(
        title: title,
        children: [
          Semantics(
            liveRegion: true,
            child: Text(
              "C'est fait : tout est remis à zéro.",
              style: largeText(context, bold: true),
            ),
          ),
          const SizedBox(height: 24),
          PrimaryButton(
            label: "Retour à l'accueil",
            onPressed: () => Navigator.of(context).popUntil((route) => route.isFirst),
          ),
        ],
      );
    }
    final read = this.read;
    if (read is! FreshDone) return AccountPage(title: title, children: whileReading(context));
    final (:family, :children) = read.fresh;
    if (children.isEmpty) {
      return AccountPage(
        title: title,
        children: [
          Text(
            "Il n'y a aucun enfant dans ta famille : rien à effacer.",
            style: largeText(context),
          ),
        ],
      );
    }
    return AccountPage(
      title: title,
      children: [
        Text(
          'Tous les enfants de ta famille (${namesText([for (final c in children) c.firstName])}) '
          'seront effacés, avec leurs points et leurs accessoires.',
          style: largeText(context),
        ),
        if (family.parentCount > 1) ...[
          const SizedBox(height: 12),
          Text("L'autre parent les perdra aussi.", style: largeText(context, bold: true)),
        ],
        const SizedBox(height: 12),
        Text('Ton compte et ta famille restent.', style: largeText(context)),
        const SizedBox(height: 12),
        Text(
          "C'est définitif : on ne peut pas revenir en arrière.",
          style: largeText(context, bold: true),
        ),
        const SizedBox(height: 24),
        ConfirmForm(
          word: 'EFFACER',
          action: 'Tout effacer',
          busyLabel: 'Effacement…',
          erase: ref.read(accountRepositoryProvider).resetFamily,
          onDone: () {
            setState(() => _done = true);
            widget.store.refresh();
          },
        ),
      ],
    );
  }
}
