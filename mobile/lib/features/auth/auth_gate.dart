import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/auth_repository.dart';
import 'sign_in_screen.dart';
import 'signed_in_screen.dart';

/// Shows the sign-in screen or the app, following the session kept on the phone.
class AuthGate extends ConsumerWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return switch (ref.watch(sessionProvider).value) {
      null || SessionLoading() => const Scaffold(
        body: Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement')),
      ),
      SignedOut() => const SignInScreen(),
      SignedIn(:final email) => SignedInScreen(email: email),
      SignInUnavailable() => const Scaffold(
        body: Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Text(
              "Cette version de l'app n'est reliée à aucun serveur : la connexion est impossible.",
              textAlign: TextAlign.center,
            ),
          ),
        ),
      ),
    };
  }
}
