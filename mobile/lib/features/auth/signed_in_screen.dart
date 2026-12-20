import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../data/auth_repository.dart';

/// The app once signed in. For now, who is signed in and « Se déconnecter »: the family and the
/// children come with US-53 and US-57.
class SignedInScreen extends ConsumerWidget {
  const SignedInScreen({super.key, required this.email});

  final String email;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final text = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Semantics(
                header: true,
                child: Text(
                  'Bienvenue',
                  style: text.headlineLarge?.copyWith(fontWeight: FontWeight.w800),
                ),
              ),
              const SizedBox(height: 8),
              if (email.isNotEmpty) Text('Connecté avec $email', style: text.titleMedium),
              const Spacer(),
              SecondaryButton(
                label: 'Se déconnecter',
                onPressed: () => ref.read(authRepositoryProvider).signOut(),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
