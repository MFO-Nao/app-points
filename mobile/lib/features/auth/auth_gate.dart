import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/auth_repository.dart';
import '../demo/creature_demo_screen.dart';
import '../family/family_gate.dart';
import '../home/home_screen.dart';
import 'sign_in_screen.dart';

/// Shows the sign-in screen or the app, following the session kept on the phone.
class AuthGate extends ConsumerWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Signed out from anywhere (another phone deleted the account, the session expired): close the
    // pages opened over the app, so the sign-in screen shows.
    ref.listen(sessionProvider, (_, next) {
      if (next.value case SignedOut() || SignInUnavailable()) {
        Navigator.of(context).popUntil((route) => route.isFirst);
      }
    });
    return switch (ref.watch(sessionProvider).value) {
      null || SessionLoading() => const Scaffold(
        body: Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement')),
      ),
      SignedOut(:final accountDeleted, :final appleLeft) => SignInScreen(
        accountDeleted: accountDeleted,
        appleLeft: appleLeft,
      ),
      // Keyed by account: another parent on this phone reads their own family.
      SignedIn(:final email) => FamilyGate(
        key: ValueKey(email),
        builder: (context, family) => HomeScreen(family: family),
      ),
      SignInUnavailable() => const Scaffold(
        body: Center(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  "Cette version de l'app n'est reliée à aucun serveur : la connexion est impossible.",
                  textAlign: TextAlign.center,
                ),
                SizedBox(height: 16),
                // Builds without a server still show the creatures (US-55).
                CreatureDemoLink(),
              ],
            ),
          ),
        ),
      ),
    };
  }
}
