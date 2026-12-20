import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../data/family_repository.dart';
import '../../data/result.dart';
import 'family_messages.dart';
import 'family_setup_screen.dart';

/// Shows the app to a parent who has a family, the create-or-join screen otherwise.
class FamilyGate extends ConsumerStatefulWidget {
  const FamilyGate({super.key, required this.builder});

  /// The app, once the family is known.
  final Widget Function(BuildContext context, Family family) builder;

  @override
  ConsumerState<FamilyGate> createState() => _FamilyGateState();
}

class _FamilyGateState extends ConsumerState<FamilyGate> {
  /// Null while loading; then the family, null inside when the parent has none.
  FamilyResult<Family?>? _state;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _state = null);
    final result = await ref.read(familyRepositoryProvider).loadMyFamily();
    if (mounted) setState(() => _state = result);
  }

  @override
  Widget build(BuildContext context) {
    return switch (_state) {
      null => const Scaffold(
        body: Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement')),
      ),
      Ok(value: final Family family) => widget.builder(context, family),
      Ok() => FamilySetupScreen(onReady: (family) => setState(() => _state = Ok(family))),
      Failed(:final failure) => Scaffold(
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ErrorText(familyMessage(failure)),
                  const SizedBox(height: 24),
                  PrimaryButton(label: 'Réessayer', onPressed: _load),
                ],
              ),
            ),
          ),
        ),
      ),
    };
  }
}
