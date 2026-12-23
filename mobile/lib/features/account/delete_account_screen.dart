import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../data/account_repository.dart';
import '../../data/auth_repository.dart';
import '../../data/children_repository.dart' show DataFailure;
import '../../data/result.dart';
import '../children/children_messages.dart' show dataMessages;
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

  /// Éclo is out of the Apple account: not asked again if the deletion itself has to be retried.
  var _appleDone = false;

  /// Éclo stays in the Apple account, and the parent will be told how to withdraw it.
  var _appleLeft = false;

  bool get _apple => switch (ref.read(sessionProvider).value) {
    SignedIn(:final apple) => apple,
    _ => false,
  };

  /// Withdraws Éclo from the Apple account first (ADR 0038). Only a closed sheet or a missing
  /// network stop the deletion: a parent can always delete their account.
  Future<String?> _withdrawApple() async {
    if (!_apple || _appleDone) return null;
    // Linked on an iPhone, deleted from an Android phone: Apple cannot be asked here.
    if (!ref.read(authRepositoryProvider).appleAvailable) {
      _appleLeft = true;
      return null;
    }
    switch (await ref.read(accountRepositoryProvider).revokeApple()) {
      case Ok():
        _appleDone = true;
        _appleLeft = false;
      case Failed(failure: RevokeFailure.refused):
        _appleLeft = true;
      case Failed(failure: RevokeFailure.canceled):
        return "Rien n'a changé : confirme avec Apple pour supprimer ton compte.";
      case Failed(failure: RevokeFailure.network):
        return dataMessages[DataFailure.network];
    }
    return null;
  }

  void _leave() {
    final auth = ref.read(authRepositoryProvider);
    // Back to the first screen, which becomes the sign-in screen.
    Navigator.of(context).popUntil((route) => route.isFirst);
    auth.leaveDeletedAccount(appleLeft: _appleLeft);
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
        if (_apple && ref.read(authRepositoryProvider).appleAvailable) ...[
          const SizedBox(height: 12),
          Text(
            'Apple te demandera de confirmer, pour retirer Éclo de ton compte Apple.',
            style: largeText(context),
          ),
        ],
        const SizedBox(height: 24),
        ConfirmForm(
          word: 'SUPPRIMER',
          action: 'Supprimer mon compte',
          busyLabel: 'Suppression…',
          before: _withdrawApple,
          erase: ref.read(accountRepositoryProvider).deleteAccount,
          onDone: _leave,
        ),
      ],
    );
  }
}
