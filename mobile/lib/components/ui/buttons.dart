import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';

const _shape = RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(16)));
const _minimum = Size.fromHeight(56);
const _label = TextStyle(fontSize: 18, fontWeight: FontWeight.w800);

/// The main action of a screen: dark, full width, 56 points high.
class PrimaryButton extends StatelessWidget {
  const PrimaryButton({super.key, required this.label, required this.onPressed});

  final String label;

  /// Null while the action waits: the button is greyed.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: EcloColors.foreground,
        foregroundColor: EcloColors.background,
        minimumSize: _minimum,
        shape: _shape,
        textStyle: _label,
      ),
      child: Text(label),
    );
  }
}

/// Another way through: outlined, full width.
class SecondaryButton extends StatelessWidget {
  const SecondaryButton({super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return OutlinedButton(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        foregroundColor: EcloColors.foreground,
        backgroundColor: EcloColors.surface,
        minimumSize: _minimum,
        shape: _shape,
        side: const BorderSide(color: EcloColors.foreground, width: 2),
        textStyle: _label,
      ),
      child: Text(label),
    );
  }
}

/// A small action under the main one, underlined, 44 points high at least.
class LinkButton extends StatelessWidget {
  const LinkButton({super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return TextButton(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        foregroundColor: EcloColors.foreground,
        minimumSize: const Size(44, 44),
        textStyle: const TextStyle(
          fontWeight: FontWeight.w700,
          decoration: TextDecoration.underline,
        ),
      ),
      child: Text(label),
    );
  }
}
