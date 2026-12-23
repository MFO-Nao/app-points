import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../components/ui/privacy_link.dart';
import '../../config/theme.dart';
import '../../data/auth_repository.dart';
import '../../data/family_repository.dart';
import '../../data/result.dart';
import '../../data/sound_setting.dart';
import '../account/delete_account_screen.dart';
import '../account/reset_screen.dart';
import '../auth/auth_messages.dart';
import '../children/children_store.dart';
import '../demo/creature_demo_screen.dart';
import '../family/family_code_card.dart';

/// The parent's settings (US-64): the family code, the sounds of this phone, the accounts that open
/// this account, erasing for good, signing out.
class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key, required this.family, required this.store});

  final Family family;

  /// The children shown at home, read again after a reset.
  final ChildrenStore store;

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  /// The account being linked, if any: « Apple » or « Google ».
  String? _linking;
  String? _error;

  Future<void> _link(String account, Future<AuthResult> Function() link) async {
    setState(() {
      _linking = account;
      _error = null;
    });
    final result = await link();
    if (!mounted) return;
    setState(() {
      _linking = null;
      if (result case Failed(:final failure)) _error = authMessage(failure);
    });
  }

  Future<void> _signOut() async {
    final auth = ref.read(authRepositoryProvider);
    // Back to the first screen, which becomes the sign-in screen.
    Navigator.of(context).popUntil((route) => route.isFirst);
    await auth.signOut();
  }

  void _openReset() =>
      Navigator.of(context)
          .push(MaterialPageRoute<void>(builder: (_) => ResetScreen(store: widget.store)));

  void _openDelete() =>
      Navigator.of(context)
          .push(MaterialPageRoute<void>(builder: (_) => DeleteAccountScreen(onReset: _openReset)));

  Widget _header(BuildContext context, String label) => Semantics(
    header: true,
    child: Text(
      label,
      style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final sounds = ref.watch(soundSettingProvider);
    final auth = ref.watch(authRepositoryProvider);
    final session = ref.watch(sessionProvider).value;
    final email = session is SignedIn ? session.email : '';
    final google = session is SignedIn && session.google;
    final apple = session is SignedIn && session.apple;
    return Scaffold(
      appBar: AppBar(title: const Text('Réglages'), backgroundColor: Colors.transparent),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              FamilyCodeCard(code: widget.family.code),
              const SizedBox(height: 32),
              _header(context, 'Sons'),
              const SizedBox(height: 8),
              ListenableBuilder(
                listenable: sounds,
                builder: (context, _) => _SoundSwitch(
                  on: sounds.on,
                  onChanged: (on) => sounds.set(on: on),
                ),
              ),
              const SizedBox(height: 32),
              _header(context, 'Ton compte'),
              const SizedBox(height: 8),
              if (email.isNotEmpty) Text('Connecté avec $email', style: text.bodyLarge),
              const SizedBox(height: 16),
              Text('Comptes liés', style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              if (email.isNotEmpty) _LinkedAccount('E-mail : $email'),
              if (apple) const _LinkedAccount('Compte Apple lié'),
              if (google) const _LinkedAccount('Compte Google lié'),
              const SizedBox(height: 16),
              if (!apple && auth.appleAvailable) ...[
                const Text('Lie ton compte Apple pour te connecter avec lui la prochaine fois.'),
                const SizedBox(height: 12),
                SecondaryButton(
                  label: _linking == 'Apple' ? 'Liaison…' : 'Lier mon compte Apple',
                  onPressed: _linking != null ? null : () => _link('Apple', auth.linkApple),
                ),
                const SizedBox(height: 16),
              ],
              if (!google && auth.googleAvailable) ...[
                const Text('Lie ton compte Google pour te connecter avec lui la prochaine fois.'),
                const SizedBox(height: 12),
                SecondaryButton(
                  label: _linking == 'Google' ? 'Liaison…' : 'Lier mon compte Google',
                  onPressed: _linking != null ? null : () => _link('Google', auth.linkGoogle),
                ),
              ],
              if (_error != null) ...[const SizedBox(height: 12), ErrorText(_error!)],
              const SizedBox(height: 32),
              _header(context, 'Données'),
              const SizedBox(height: 8),
              _DataAction(
                key: const Key('open-reset'),
                label: 'Remettre à zéro',
                detail: 'Effacer les enfants et leurs points',
                onTap: _openReset,
              ),
              const SizedBox(height: 8),
              _DataAction(
                key: const Key('open-delete'),
                label: 'Supprimer mon compte',
                detail: 'Effacer ton adresse e-mail et tes données',
                onTap: _openDelete,
              ),
              const SizedBox(height: 32),
              SecondaryButton(label: 'Se déconnecter', onPressed: _signOut),
              const SizedBox(height: 16),
              const PrivacyLink(),
              const CreatureDemoLink(),
            ],
          ),
        ),
      ),
    );
  }
}

/// The « Sons » switch, for this phone.
class _SoundSwitch extends StatelessWidget {
  const _SoundSwitch({required this.on, required this.onChanged});

  final bool on;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Material(
    color: EcloColors.surface,
    borderRadius: const BorderRadius.all(Radius.circular(16)),
    clipBehavior: Clip.antiAlias,
    child: SwitchListTile(
      key: const Key('sounds'),
      value: on,
      onChanged: onChanged,
      activeTrackColor: EcloColors.foreground,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      title: const Text('Sons', style: TextStyle(fontWeight: FontWeight.w800)),
      subtitle: const Text('Sur ce téléphone'),
    ),
  );
}

/// An account that opens this one: the e-mail address, Apple, Google.
class _LinkedAccount extends StatelessWidget {
  const _LinkedAccount(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Row(
      children: [
        const ExcludeSemantics(child: Icon(Icons.check_circle, color: EcloColors.eggSpot)),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            label,
            style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
          ),
        ),
      ],
    ),
  );
}

/// One of the « Données » rows, opening a page that erases for good.
class _DataAction extends StatelessWidget {
  const _DataAction({super.key, required this.label, required this.detail, required this.onTap});

  final String label;
  final String detail;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: EcloColors.surface,
    borderRadius: const BorderRadius.all(Radius.circular(16)),
    clipBehavior: Clip.antiAlias,
    child: ListTile(
      onTap: onTap,
      minTileHeight: 56,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      title: Text(
        label,
        style: const TextStyle(fontWeight: FontWeight.w800, color: EcloColors.danger),
      ),
      subtitle: Text(detail),
      trailing: const ExcludeSemantics(child: Text('›', style: TextStyle(fontSize: 24))),
    ),
  );
}
