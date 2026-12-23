import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/brand/egg_icon.dart';
import '../../components/ui/apple_button.dart';
import '../../components/ui/buttons.dart';
import '../../components/ui/privacy_link.dart';
import '../../config/theme.dart';
import '../../data/auth_repository.dart';
import '../../data/result.dart';
import 'auth_messages.dart';

enum _Step { choose, email, code }

/// Signing in (US-52, US-66): with Apple on an iPhone, with Google, or with a code received by
/// e-mail. Once signed in, the session changes and [AuthGate] shows the app.
class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key, this.accountDeleted = false, this.appleLeft = false});

  /// The parent has just deleted their account, and is told so.
  final bool accountDeleted;

  /// Éclo is still in their Apple account, and they are told how to withdraw it.
  final bool appleLeft;

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _email = TextEditingController();
  final _code = TextEditingController();
  _Step _step = _Step.choose;
  bool _busy = false;
  String? _error;
  String? _notice;

  @override
  void dispose() {
    _email.dispose();
    _code.dispose();
    super.dispose();
  }

  AuthRepository get _auth => ref.read(authRepositoryProvider);

  /// Runs [request] with the buttons waiting, then shows its failure, if any.
  Future<bool> _run(Future<AuthResult> Function() request) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final result = await request();
    if (!mounted) return false;
    setState(() {
      _busy = false;
      if (result case Failed(:final failure)) _error = authMessage(failure);
    });
    return result is Ok;
  }

  Future<void> _sendCode() async {
    if (await _run(() => _auth.sendCode(_email.text))) {
      setState(() {
        _step = _Step.code;
        _notice = codeSentText(_email.text);
        _code.clear();
      });
    }
  }

  void _goTo(_Step step) => setState(() {
    _step = step;
    _error = null;
    _notice = null;
  });

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return PopScope(
      // The phone's back gesture steps back through the form before leaving the app.
      canPop: _step == _Step.choose,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _goTo(_step == _Step.code ? _Step.email : _Step.choose);
      },
      child: Scaffold(
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: AutofillGroup(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Center(child: ExcludeSemantics(child: EggIcon(size: 120))),
                      const SizedBox(height: 16),
                      Semantics(
                        header: true,
                        child: Text(
                          appName,
                          textAlign: TextAlign.center,
                          style: text.displayMedium?.copyWith(fontWeight: FontWeight.w800),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(appDescription, textAlign: TextAlign.center, style: text.titleMedium),
                      const SizedBox(height: 32),
                      ...switch (_step) {
                        _Step.choose => _choose(),
                        _Step.email => _emailForm(),
                        _Step.code => _codeForm(),
                      },
                      if (_error != null) ...[
                        const SizedBox(height: 16),
                        Semantics(
                          liveRegion: true,
                          child: Text(
                            _error!,
                            textAlign: TextAlign.center,
                            style: text.bodyLarge?.copyWith(
                              color: EcloColors.danger,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _choose() => [
    if (widget.accountDeleted) ...[
      Semantics(
        liveRegion: true,
        child: Text(
          'Ton compte est supprimé.',
          key: const Key('account-deleted'),
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
        ),
      ),
      if (widget.appleLeft) ...[
        const SizedBox(height: 8),
        const Text(appleLeftText, textAlign: TextAlign.center),
      ],
      const SizedBox(height: 16),
    ],
    if (_auth.appleAvailable) ...[
      AppleButton(onPressed: _busy ? null : () => _run(_auth.signInWithApple)),
      const SizedBox(height: 12),
    ],
    if (_auth.googleAvailable) ...[
      PrimaryButton(
        label: _busy ? 'Connexion…' : 'Se connecter avec Google',
        onPressed: _busy ? null : () => _run(_auth.signInWithGoogle),
      ),
      const SizedBox(height: 12),
    ],
    SecondaryButton(
      label: 'Recevoir un code par e-mail',
      onPressed: _busy ? null : () => _goTo(_Step.email),
    ),
    const SizedBox(height: 8),
    const PrivacyLink(),
  ];

  List<Widget> _emailForm() => [
    TextField(
      controller: _email,
      autofocus: true,
      keyboardType: TextInputType.emailAddress,
      autofillHints: const [AutofillHints.email],
      autocorrect: false,
      enableSuggestions: false,
      textInputAction: TextInputAction.send,
      onSubmitted: _busy ? null : (_) => _sendCode(),
      decoration: _field('Ton adresse e-mail'),
    ),
    const SizedBox(height: 16),
    PrimaryButton(
      label: _busy ? 'Envoi…' : 'Recevoir un code',
      onPressed: _busy ? null : _sendCode,
    ),
    LinkButton(label: 'Retour', onPressed: _busy ? null : () => _goTo(_Step.choose)),
  ];

  List<Widget> _codeForm() => [
    if (_notice != null) ...[
      Semantics(liveRegion: true, child: Text(_notice!, textAlign: TextAlign.center)),
      const SizedBox(height: 16),
    ],
    TextField(
      controller: _code,
      autofocus: true,
      keyboardType: TextInputType.number,
      autofillHints: const [AutofillHints.oneTimeCode],
      maxLength: 7,
      textInputAction: TextInputAction.done,
      onSubmitted: _busy ? null : (_) => _run(() => _auth.verifyCode(_email.text, _code.text)),
      decoration: _field('Code reçu par e-mail'),
    ),
    const SizedBox(height: 8),
    PrimaryButton(
      label: _busy ? 'Vérification…' : 'Se connecter',
      onPressed: _busy ? null : () => _run(() => _auth.verifyCode(_email.text, _code.text)),
    ),
    Wrap(
      alignment: WrapAlignment.spaceBetween,
      children: [
        LinkButton(label: "Changer d'e-mail", onPressed: _busy ? null : () => _goTo(_Step.email)),
        LinkButton(label: 'Renvoyer le code', onPressed: _busy ? null : _sendCode),
      ],
    ),
  ];

  InputDecoration _field(String label) => InputDecoration(
    labelText: label,
    filled: true,
    fillColor: EcloColors.surface,
    counterText: '',
    border: const OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(16))),
  );
}
