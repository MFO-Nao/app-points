import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../config/theme.dart';

/// The family code, to give to the other parent: shown large, and copied in one touch. Sharing it
/// through the phone's share sheet comes with US-65.
class FamilyCodeCard extends StatefulWidget {
  const FamilyCodeCard({super.key, required this.code});

  final String code;

  @override
  State<FamilyCodeCard> createState() => _FamilyCodeCardState();
}

class _FamilyCodeCardState extends State<FamilyCodeCard> {
  bool _copied = false;
  Timer? _reset;

  @override
  void dispose() {
    _reset?.cancel();
    super.dispose();
  }

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: widget.code));
    if (!mounted) return;
    setState(() => _copied = true);
    _reset?.cancel();
    _reset = Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: EcloColors.surface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: EcloColors.foreground, width: 2),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Code de la famille', textAlign: TextAlign.center, style: text.titleMedium),
            const SizedBox(height: 8),
            Semantics(
              label: 'Code de la famille : ${widget.code.split('').join(' ')}',
              excludeSemantics: true,
              child: Text(
                widget.code,
                key: const Key('family-code'),
                textAlign: TextAlign.center,
                style: text.displaySmall?.copyWith(
                  fontWeight: FontWeight.w800,
                  letterSpacing: 8,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ),
            const SizedBox(height: 12),
            SecondaryButton(label: _copied ? 'Code copié' : 'Copier le code', onPressed: _copy),
          ],
        ),
      ),
    );
  }
}
