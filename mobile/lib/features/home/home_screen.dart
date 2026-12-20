import 'package:material_ui/material_ui.dart';

import '../../data/family_repository.dart';
import '../family/family_code_card.dart';
import '../settings/settings_screen.dart';

/// The app once in a family. For now the family code and the settings: the children come with
/// US-57.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.family});

  final Family family;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        actions: [
          IconButton(
            tooltip: 'Réglages',
            iconSize: 28,
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            icon: const Icon(Icons.settings_outlined),
            onPressed: () =>
                Navigator.of(context)
                    .push(MaterialPageRoute<void>(builder: (_) => SettingsScreen(family: family))),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Semantics(
              header: true,
              child: Text(
                'Ta famille',
                style: text.headlineLarge?.copyWith(fontWeight: FontWeight.w800),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              family.parentCount < 2
                  ? "Donne ce code à l'autre parent pour qu'il rejoigne la famille."
                  : 'Les deux parents sont dans la famille.',
              style: text.titleMedium,
            ),
            const SizedBox(height: 24),
            FamilyCodeCard(code: family.code),
          ],
        ),
      ),
    );
  }
}
