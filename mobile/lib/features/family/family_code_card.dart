import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../config/theme.dart';
import 'share_text.dart';

/// The family code, to give to the other parent: shown large, shared through the phone's share sheet
/// or copied in one touch.
class FamilyCodeCard extends ConsumerStatefulWidget {
  const FamilyCodeCard({super.key, required this.code});

  final String code;

  @override
  ConsumerState<FamilyCodeCard> createState() => _FamilyCodeCardState();
}

class _FamilyCodeCardState extends ConsumerState<FamilyCodeCard> {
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

  Future<void> _share(BuildContext button) async {
    // Where the sheet points on an iPad; a phone ignores it.
    final box = button.findRenderObject()! as RenderBox;
    final origin = box.localToGlobal(Offset.zero) & box.size;
    try {
      await ref.read(shareTextProvider)(familyInvitation(widget.code), origin);
    } catch (_) {
      // No share sheet on this phone: the code is still there to copy.
    }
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
            Builder(
              builder: (button) =>
                  SecondaryButton(label: 'Partager le code', onPressed: () => _share(button)),
            ),
            const SizedBox(height: 12),
            SecondaryButton(label: _copied ? 'Code copié' : 'Copier le code', onPressed: _copy),
          ],
        ),
      ),
    );
  }
}
