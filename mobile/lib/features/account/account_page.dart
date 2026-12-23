import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../data/children_repository.dart';
import '../../data/family_repository.dart';
import '../../data/result.dart';
import '../family/family_messages.dart';

/// « Léa », « Léa et Léo », « Léa, Léo et Lou ».
String namesText(List<String> names) => switch (names) {
  [] => '',
  [final one] => one,
  _ => '${names.sublist(0, names.length - 1).join(', ')} et ${names.last}',
};

/// A page that erases something for good: its title, then what it says.
class AccountPage extends StatelessWidget {
  const AccountPage({super.key, required this.title, required this.children});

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

TextStyle? largeText(BuildContext context, {bool bold = false}) =>
    Theme.of(context).textTheme.bodyLarge
        ?.copyWith(fontSize: 18, fontWeight: bold ? FontWeight.w700 : null);

/// What the page reads before saying what erasing would do: the family, read again (the other
/// parent may have joined or left), and, to reset, its children.
typedef FreshData = ({Family family, List<Child> children});

sealed class FreshState {
  const FreshState();
}

final class FreshReading extends FreshState {
  const FreshReading();
}

final class FreshFailed extends FreshState {
  const FreshFailed(this.message);
  final String message;
}

final class FreshDone extends FreshState {
  const FreshDone(this.fresh);
  final FreshData fresh;
}

mixin FreshRead<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  FreshState read = const FreshReading();

  /// Whether the children are read too.
  bool get withChildren;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => read = const FreshReading());
    final (family, children) = await (
      ref.read(familyRepositoryProvider).loadMyFamily(),
      withChildren
          ? ref.read(childrenRepositoryProvider).listChildren()
          : Future.value(const Ok<List<Child>, DataFailure>([])),
    ).wait;
    if (!mounted) return;
    setState(() {
      read = switch ((family, children)) {
        (Ok(value: final family?), Ok(value: final children)) => FreshDone((
          family: family,
          children: children,
        )),
        (Failed(:final failure), _) => FreshFailed(familyMessage(failure)),
        (Ok(), Failed()) => const FreshFailed("Les enfants de ta famille n'ont pas pu être lus."),
        // No family any more: nothing of it to erase.
        (Ok(), _) => FreshFailed(familyMessage(FamilyFailure.unknown)),
      };
    });
  }

  List<Widget> whileReading(BuildContext context) => switch (read) {
    FreshReading() => const [
      SizedBox(height: 48),
      Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement')),
    ],
    FreshFailed(:final message) => [
      ErrorText(message),
      const SizedBox(height: 24),
      PrimaryButton(label: 'Réessayer', onPressed: _load),
    ],
    FreshDone() => const [],
  };
}
