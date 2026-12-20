import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/theme.dart';
import '../../data/auth_repository.dart';
import '../../data/family_repository.dart';
import '../../data/result.dart';
import '../auth/auth_messages.dart';
import '../demo/creature_demo_screen.dart';
import '../family/family_code_card.dart';

/// The parent's settings: the family code, the accounts that open this account, signing out.
class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key, required this.family});

  final Family family;

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _linkGoogle() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final result = await ref.read(authRepositoryProvider).linkGoogle();
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (result case Failed(:final failure)) _error = authMessage(failure);
    });
  }

  Future<void> _signOut() async {
    final auth = ref.read(authRepositoryProvider);
    // Back to the first screen, which becomes the sign-in screen.
    Navigator.of(context).popUntil((route) => route.isFirst);
    await auth.signOut();
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final auth = ref.watch(authRepositoryProvider);
    final session = ref.watch(sessionProvider).value;
    final email = session is SignedIn ? session.email : '';
    final google = session is SignedIn && session.google;
    return Scaffold(
      appBar: AppBar(title: const Text('Réglages'), backgroundColor: Colors.transparent),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            FamilyCodeCard(code: widget.family.code),
            const SizedBox(height: 32),
            Semantics(
              header: true,
              child: Text(
                'Ton compte',
                style: text.titleLarge?.copyWith(fontWeight: FontWeight.w800),
              ),
            ),
            const SizedBox(height: 8),
            if (email.isNotEmpty) Text('Connecté avec $email', style: text.bodyLarge),
            const SizedBox(height: 16),
            if (google)
              Row(
                children: [
                  const ExcludeSemantics(
                    child: Icon(Icons.check_circle, color: EcloColors.eggSpot),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Compte Google lié',
                      style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              )
            else if (auth.googleAvailable) ...[
              const Text('Lie ton compte Google pour te connecter avec lui la prochaine fois.'),
              const SizedBox(height: 12),
              SecondaryButton(
                label: _busy ? 'Liaison…' : 'Lier mon compte Google',
                onPressed: _busy ? null : _linkGoogle,
              ),
            ],
            if (_error != null) ...[const SizedBox(height: 12), ErrorText(_error!)],
            const SizedBox(height: 32),
            SecondaryButton(label: 'Se déconnecter', onPressed: _signOut),
            const SizedBox(height: 16),
            const CreatureDemoLink(),
          ],
        ),
      ),
    );
  }
}
