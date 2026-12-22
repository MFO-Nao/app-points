import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../data/account_repository.dart';
import '../../data/auth_repository.dart';
import 'confirm_form.dart';
import 'account_page.dart';

/// « Supprimer mon compte » (ADR 0019): erases the parent, and the family with them if they are
/// alone in it.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({super.key, required this.onReset});

  /// Opens « Remettre à zéro », to erase everything first.
  final VoidCallback onReset;

  @override
  ConsumerState<DeleteAccountScreen> createState() => _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen>
    with FreshRead<DeleteAccountScreen> {
  @override
  bool get withChildren => false;

  void _leave() {
    final auth = ref.read(authRepositoryProvider);
    // Back to the first screen, which becomes the sign-in screen.
    Navigator.of(context).popUntil((route) => route.isFirst);
    auth.leaveDeletedAccount();
  }

  @override
  Widget build(BuildContext context) {
    const title = 'Supprimer mon compte';
    final read = this.read;
    if (read is! FreshDone) return AccountPage(title: title, children: whileReading(context));
    final others = read.fresh.family.parentCount > 1;
    return AccountPage(
      title: title,
      children: [
        if (others) ...[
          Text('Ton compte et ton adresse e-mail seront supprimés.', style: largeText(context)),
          const SizedBox(height: 12),
          Text(
            "Les enfants et leurs points restent à l'autre parent, même les points que tu as "
            'donnés. Pour tout effacer, commence par remettre à zéro.',
            style: largeText(context),
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: LinkButton(label: 'Remettre à zéro', onPressed: widget.onReset),
          ),
        ] else
          Text(
            'Ton compte et ton adresse e-mail seront supprimés, avec ta famille, tous les enfants '
            'et leurs points.',
            style: largeText(context),
          ),
        const SizedBox(height: 12),
        Text(
          "C'est immédiat et définitif : on ne peut pas revenir en arrière.",
          style: largeText(context, bold: true),
        ),
        const SizedBox(height: 24),
        ConfirmForm(
          word: 'SUPPRIMER',
          action: 'Supprimer mon compte',
          busyLabel: 'Suppression…',
          erase: ref.read(accountRepositoryProvider).deleteAccount,
          onDone: _leave,
        ),
      ],
    );
  }
}
