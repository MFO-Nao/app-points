import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/creature/creature.dart';
import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart';
import '../../data/result.dart';
import '../../domain/child.dart';
import 'children_messages.dart';
import 'color_picker.dart';
import 'egg_picker.dart';

/// A new child: their first name, the kind of egg and its colour, all for good. Pops with the child
/// once added.
class NewChildScreen extends ConsumerStatefulWidget {
  const NewChildScreen({super.key});

  @override
  ConsumerState<NewChildScreen> createState() => _NewChildScreenState();
}

class _NewChildScreenState extends ConsumerState<NewChildScreen> {
  final _firstName = TextEditingController();
  var _species = species.first;
  var _palette = palettes.first;
  var _busy = false;
  String? _error;

  @override
  void dispose() {
    _firstName.dispose();
    super.dispose();
  }

  Future<void> _create() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final result = await ref
        .read(childrenRepositoryProvider)
        .addChild(firstName: _firstName.text, species: _species, palette: _palette);
    if (!mounted) return;
    switch (result) {
      case Ok(value: final child):
        Navigator.of(context).pop(child);
      case Failed(:final failure):
        setState(() {
          _busy = false;
          _error = newChildMessages[failure];
        });
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: Text('Nouvel œuf', style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: SizedBox(
                  width: 160,
                  child: Creature(species: _species, stage: stages.first, palette: _palette),
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _firstName,
                textCapitalization: TextCapitalization.words,
                autocorrect: false,
                maxLength: firstNameMaxLength + 10,
                textInputAction: TextInputAction.done,
                decoration: const InputDecoration(
                  labelText: 'Prénom',
                  filled: true,
                  fillColor: EcloColors.surface,
                  counterText: '',
                  border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(16))),
                ),
              ),
              const SizedBox(height: 24),
              EggPicker(
                value: _species,
                palette: _palette,
                onChanged: (kind) => setState(() => _species = kind),
              ),
              const SizedBox(height: 24),
              ColorPicker(
                value: _palette,
                onChanged: (palette) => setState(() => _palette = palette),
              ),
              const SizedBox(height: 16),
              Text(
                "Le type d'œuf et sa couleur ne pourront plus changer.",
                textAlign: TextAlign.center,
                style: text.bodyMedium,
              ),
              if (_error != null) ...[const SizedBox(height: 16), ErrorText(_error!)],
              const SizedBox(height: 24),
              PrimaryButton(
                label: _busy ? 'Création…' : "Créer l'œuf",
                onPressed: _busy ? null : _create,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
