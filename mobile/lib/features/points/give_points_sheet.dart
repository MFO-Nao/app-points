import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart' show DataFailure;
import '../../data/points_repository.dart';
import '../../data/result.dart';
import '../../domain/gift.dart';
import 'points_messages.dart';
import 'points_slider.dart';

/// Opens « Donner des points », starting afresh: how many points and why. [give] sends them; the
/// sheet closes with the gift once saved, and stays open on a failure, to try again.
Future<Gift?> showGivePointsSheet(
  BuildContext context, {
  required Color color,
  required Future<Result<void, DataFailure>> Function(Gift gift) give,
}) => showModalBottomSheet<Gift>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  backgroundColor: EcloColors.background,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
  ),
  builder: (_) => GivePointsSheet(color: color, give: give),
);

class GivePointsSheet extends StatefulWidget {
  const GivePointsSheet({super.key, required this.color, required this.give});

  final Color color;
  final Future<Result<void, DataFailure>> Function(Gift gift) give;

  @override
  State<GivePointsSheet> createState() => _GivePointsSheetState();
}

class _GivePointsSheetState extends State<GivePointsSheet> {
  final _reason = TextEditingController();
  final _reasonFocus = FocusNode();
  var _points = defaultPointsPerGift;
  var _busy = false;

  // Nothing is said before the first attempt; then the message follows what is typed.
  var _tried = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _reason.addListener(() {
      if (_tried) setState(() {});
    });
  }

  @override
  void dispose() {
    _reason.dispose();
    _reasonFocus.dispose();
    super.dispose();
  }

  Future<void> _give() async {
    // Set at once: a quick double tap gives the points only once.
    if (_busy) return;
    setState(() => _tried = true);
    if (!isReason(_reason.text)) return _reasonFocus.requestFocus();
    final gift = Gift(points: _points, reason: normalizeReason(_reason.text));
    setState(() {
      _busy = true;
      _error = null;
    });
    final result = await widget.give(gift);
    if (!mounted) return;
    switch (result) {
      case Ok():
        Navigator.of(context).pop(gift);
      case Failed(:final failure):
        // Nothing was saved: the points and the reason stay, to try again.
        setState(() {
          _busy = false;
          _error = giveMessages[failure];
        });
    }
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final reasonError = _tried && !isReason(_reason.text)
        ? 'Écris le motif, en $reasonMaxLength caractères au plus.'
        : null;
    return PopScope(
      // While the points are sent, the sheet waits for the answer.
      canPop: !_busy,
      child: Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Semantics(
                      header: true,
                      child: Text(
                        'Donner des points',
                        style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Fermer',
                    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                    onPressed: _busy ? null : () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              PointsSlider(
                points: _points,
                max: maxPointsPerGift,
                color: widget.color,
                onChanged: _busy ? null : (points) => setState(() => _points = points),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _reason,
                focusNode: _reasonFocus,
                readOnly: _busy,
                autocorrect: true,
                textCapitalization: TextCapitalization.sentences,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _give(),
                decoration: InputDecoration(
                  labelText: 'Motif',
                  hintText: 'Par exemple : a mis la table',
                  errorText: reasonError,
                  errorMaxLines: 2,
                  filled: true,
                  fillColor: EcloColors.surface,
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.all(Radius.circular(16)),
                  ),
                ),
              ),
              if (_error != null) ...[const SizedBox(height: 16), ErrorText(_error!)],
              const SizedBox(height: 24),
              PrimaryButton(label: _busy ? 'Envoi…' : 'Donner', onPressed: _busy ? null : _give),
            ],
          ),
        ),
      ),
    );
  }
}
