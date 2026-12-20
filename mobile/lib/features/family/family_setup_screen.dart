import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/brand/egg_icon.dart';
import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/theme.dart';
import '../../data/family_repository.dart';
import '../../data/result.dart';
import '../../domain/family.dart';
import 'family_code_card.dart';
import 'family_messages.dart';

enum _Step { choose, join }

/// A parent without a family creates one, or joins the other parent's with its code.
class FamilySetupScreen extends ConsumerStatefulWidget {
  const FamilySetupScreen({super.key, required this.onReady});

  /// Called with the family once the parent is in it.
  final ValueChanged<Family> onReady;

  @override
  ConsumerState<FamilySetupScreen> createState() => _FamilySetupScreenState();
}

class _FamilySetupScreenState extends ConsumerState<FamilySetupScreen> {
  final _code = TextEditingController();
  _Step _step = _Step.choose;
  bool _busy = false;
  String? _error;

  /// The family just created, shown with its code before going on.
  Family? _created;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _run(Future<FamilyResult<Family>> Function() request, {required bool create}) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final result = await request();
    if (!mounted) return;
    setState(() => _busy = false);
    switch (result) {
      case Ok(value: final family) when create:
        setState(() => _created = family);
      case Ok(value: final family):
        widget.onReady(family);
      case Failed(:final failure):
        setState(() => _error = familyMessage(failure));
    }
  }

  /// Creates the family. When an earlier touch created it but its answer was lost, the server says
  /// the parent is already in a family: read that family and show its code, as the web app does.
  Future<FamilyResult<Family>> _create(FamilyRepository repository) async {
    final result = await repository.createFamily();
    if (result case Failed(failure: FamilyFailure.alreadyInFamily)) {
      return switch (await repository.loadMyFamily()) {
        Ok(value: final Family family) => Ok(family),
        Ok() => const Failed(FamilyFailure.unknown),
        Failed(:final failure) => Failed(failure),
      };
    }
    return result;
  }

  void _goTo(_Step step) => setState(() {
    _step = step;
    _error = null;
  });

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final repository = ref.read(familyRepositoryProvider);
    final created = _created;
    return PopScope(
      canPop: _step == _Step.choose || created != null,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _goTo(_Step.choose);
      },
      child: Scaffold(
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Center(child: ExcludeSemantics(child: EggIcon(size: 96))),
                    const SizedBox(height: 12),
                    Semantics(
                      header: true,
                      child: Text(
                        appName,
                        textAlign: TextAlign.center,
                        style: text.displaySmall?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ),
                    Text(
                      created != null ? 'Ta famille est créée' : 'Ta famille',
                      textAlign: TextAlign.center,
                      style: text.titleMedium,
                    ),
                    const SizedBox(height: 32),
                    if (created != null) ...[
                      const Text(
                        "Donne ce code à l'autre parent pour qu'il rejoigne la famille.",
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      FamilyCodeCard(code: created.code),
                      const SizedBox(height: 16),
                      PrimaryButton(label: 'Continuer', onPressed: () => widget.onReady(created)),
                    ] else if (_step == _Step.choose) ...[
                      const Text(
                        'Les deux parents partagent la même famille et les mêmes enfants.',
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      PrimaryButton(
                        label: _busy ? 'Création…' : 'Créer notre famille',
                        onPressed: _busy
                            ? null
                            : () => _run(() => _create(repository), create: true),
                      ),
                      const SizedBox(height: 12),
                      SecondaryButton(
                        label: "J'ai un code",
                        onPressed: _busy ? null : () => _goTo(_Step.join),
                      ),
                    ] else ...[
                      TextField(
                        controller: _code,
                        autofocus: true,
                        autocorrect: false,
                        enableSuggestions: false,
                        textCapitalization: TextCapitalization.characters,
                        maxLength: familyCodeLength + 2,
                        textAlign: TextAlign.center,
                        style: text.headlineMedium?.copyWith(letterSpacing: 6),
                        textInputAction: TextInputAction.done,
                        onSubmitted: _busy ? null : (_) => _join(repository),
                        decoration: const InputDecoration(
                          labelText: "Code donné par l'autre parent",
                          filled: true,
                          fillColor: EcloColors.surface,
                          counterText: '',
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.all(Radius.circular(16)),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      PrimaryButton(
                        label: _busy ? 'Vérification…' : 'Rejoindre la famille',
                        onPressed: _busy ? null : () => _join(repository),
                      ),
                      const SizedBox(height: 12),
                      SecondaryButton(
                        label: 'Retour',
                        onPressed: _busy ? null : () => _goTo(_Step.choose),
                      ),
                    ],
                    if (_error != null) ...[const SizedBox(height: 16), ErrorText(_error!)],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _join(FamilyRepository repository) =>
      _run(() => repository.joinFamily(_code.text), create: false);
}
