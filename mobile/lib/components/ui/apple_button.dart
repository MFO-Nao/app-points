import 'package:flutter/widgets.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart' show SignInWithAppleButton;

/// « Se connecter avec Apple », drawn as Apple requires: its logo, its font, black, as large as the
/// other ways to sign in.
class AppleButton extends StatelessWidget {
  const AppleButton({super.key, required this.onPressed});

  /// Null while the action waits: the button is faded.
  final VoidCallback? onPressed;

  static const label = 'Se connecter avec Apple';

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: true,
    enabled: onPressed != null,
    label: label,
    onTap: onPressed,
    excludeSemantics: true,
    child: Opacity(
      opacity: onPressed == null ? 0.4 : 1,
      // The text is sized from the button's height, like Apple's own button: it never overflows.
      child: MediaQuery.withNoTextScaling(
        child: SignInWithAppleButton(
          onPressed: onPressed,
          text: label,
          height: 50,
          borderRadius: const BorderRadius.all(Radius.circular(16)),
        ),
      ),
    ),
  );
}
