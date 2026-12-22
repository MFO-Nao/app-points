import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../data/account_repository.dart';
import '../../data/auth_repository.dart';
import '../../data/children_repository.dart';
import '../../data/family_repository.dart';
import '../../data/result.dart';
import '../children/children_store.dart';
import '../family/family_messages.dart';
import 'confirm_form.dart';

/// « Léa », « Léa et Léo », « Léa, Léo et Lou ».
String namesText(List<String> names) => switch (names) {
  [] => '',
  [final one] => one,
  _ => '${names.sublist(0, names.length - 1).join(', ')} et ${names.last}',
};

/// A page that erases something for good: its title, then what it says.
class _AccountPage extends StatelessWidget {
  const _AccountPage({required this.title, required this.children});

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title), backgroundColor: Colors.transparent),
    body: SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
      ),
    ),
  );
}

TextStyle? _large(BuildContext context, {bool bold = false}) =>
    Theme.of(context).textTheme.bodyLarge
        ?.copyWith(fontSize: 18, fontWeight: bold ? FontWeight.w700 : null);

/// What the page reads before saying what erasing would do: the family, read again (the other
/// parent may have joined or left), and, to reset, its children.
typedef _Fresh = ({Family family, List<Child> children});

sealed class _Read {
  const _Read();
}

final class _Reading extends _Read {
  const _Reading();
}

final class _ReadFailed extends _Read {
  const _ReadFailed(this.message);
  final String message;
}

final class _ReadDone extends _Read {
  const _ReadDone(this.fresh);
  final _Fresh fresh;
}

mixin _FreshRead<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  _Read read = const _Reading();

  /// Whether the children are read too.
  bool get withChildren;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => read = const _Reading());
    final (family, children) = await (
      ref.read(familyRepositoryProvider).loadMyFamily(),
      withChildren
          ? ref.read(childrenRepositoryProvider).listChildren()
          : Future.value(const Ok<List<Child>, DataFailure>([])),
    ).wait;
    if (!mounted) return;
    setState(() {
      read = switch ((family, children)) {
        (Ok(value: final family?), Ok(value: final children)) => _ReadDone((
          family: family,
          children: children,
        )),
        (Failed(:final failure), _) => _ReadFailed(familyMessage(failure)),
        (Ok(), Failed()) => const _ReadFailed("Les enfants de ta famille n'ont pas pu être lus."),
        // No family any more: nothing of it to erase.
        (Ok(), _) => _ReadFailed(familyMessage(FamilyFailure.unknown)),
      };
    });
  }

  List<Widget> whileReading(BuildContext context) => switch (read) {
    _Reading() => const [
      SizedBox(height: 48),
      Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement')),
    ],
    _ReadFailed(:final message) => [
      ErrorText(message),
      const SizedBox(height: 24),
      PrimaryButton(label: 'Réessayer', onPressed: _load),
    ],
    _ReadDone() => const [],
  };
}

/// « Remettre à zéro » (ADR 0019): erases every child of the family, to start the game over. The
/// account and the family stay.
class ResetScreen extends ConsumerStatefulWidget {
  const ResetScreen({super.key, required this.store});

  /// The children shown at home, read again once erased.
  final ChildrenStore store;

  @override
  ConsumerState<ResetScreen> createState() => _ResetScreenState();
}

class _ResetScreenState extends ConsumerState<ResetScreen> with _FreshRead<ResetScreen> {
  var _done = false;

  @override
  bool get withChildren => true;

  @override
  Widget build(BuildContext context) {
    const title = 'Remettre à zéro';
    if (_done) {
      return _AccountPage(
        title: title,
        children: [
          Semantics(
            liveRegion: true,
            child: Text("C'est fait : tout est remis à zéro.", style: _large(context, bold: true)),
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
    if (read is! _ReadDone) return _AccountPage(title: title, children: whileReading(context));
    final (:family, :children) = read.fresh;
    if (children.isEmpty) {
      return _AccountPage(
        title: title,
        children: [
          Text("Il n'y a aucun enfant dans ta famille : rien à effacer.", style: _large(context)),
        ],
      );
    }
    return _AccountPage(
      title: title,
      children: [
        Text(
          'Tous les enfants de ta famille (${namesText([for (final c in children) c.firstName])}) '
          'seront effacés, avec leurs points et leurs accessoires.',
          style: _large(context),
        ),
        if (family.parentCount > 1) ...[
          const SizedBox(height: 12),
          Text("L'autre parent les perdra aussi.", style: _large(context, bold: true)),
        ],
        const SizedBox(height: 12),
        Text('Ton compte et ta famille restent.', style: _large(context)),
        const SizedBox(height: 12),
        Text(
          "C'est définitif : on ne peut pas revenir en arrière.",
          style: _large(context, bold: true),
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
    with _FreshRead<DeleteAccountScreen> {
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
    if (read is! _ReadDone) return _AccountPage(title: title, children: whileReading(context));
    final others = read.fresh.family.parentCount > 1;
    return _AccountPage(
      title: title,
      children: [
        if (others) ...[
          Text('Ton compte et ton adresse e-mail seront supprimés.', style: _large(context)),
          const SizedBox(height: 12),
          Text(
            "Les enfants et leurs points restent à l'autre parent, même les points que tu as "
            'donnés. Pour tout effacer, commence par remettre à zéro.',
            style: _large(context),
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: LinkButton(label: 'Remettre à zéro', onPressed: widget.onReset),
          ),
        ] else
          Text(
            'Ton compte et ton adresse e-mail seront supprimés, avec ta famille, tous les enfants '
            'et leurs points.',
            style: _large(context),
          ),
        const SizedBox(height: 12),
        Text(
          "C'est immédiat et définitif : on ne peut pas revenir en arrière.",
          style: _large(context, bold: true),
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
