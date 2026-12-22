import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';

/// A failure the screen explains, read out as soon as it shows.
class ErrorText extends StatelessWidget {
  const ErrorText(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      child: Text(
        text,
        textAlign: TextAlign.center,
        style: Theme.of(context).textTheme.bodyLarge
            ?.copyWith(color: EcloTones.of(context).danger, fontWeight: FontWeight.w700),
      ),
    );
  }
}
