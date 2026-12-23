import 'package:material_ui/material_ui.dart';

import '../../components/ui/message_text.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart' show DataFailure;
import '../../data/result.dart';
import '../../domain/confirmation.dart';
import '../children/children_messages.dart' show dataMessages;

/// Asks to type a word before erasing anything for good: a slip of the finger, or a child playing
/// with the phone, must not be enough (ADR 0019).
class ConfirmForm extends StatefulWidget {
  const ConfirmForm({
    super.key,
    required this.word,
    required this.action,
    required this.busyLabel,
    required this.erase,
    required this.onDone,
    this.before,
  });

  /// What to type to confirm, in capitals.
  final String word;

  /// What the button does, for example « Tout effacer ».
  final String action;
  final String busyLabel;
  final Future<Result<void, DataFailure>> Function() erase;
  final VoidCallback onDone;

  /// Runs once the word is typed, before [erase]; a message stops there, with nothing erased.
  final Future<String?> Function()? before;

  @override
  State<ConfirmForm> createState() => _ConfirmFormState();
}

class _ConfirmFormState extends State<ConfirmForm> {
  final _input = TextEditingController();
  final _focus = FocusNode();
  var _busy = false;
  String? _error;

  @override
  void dispose() {
    _input.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    if (!isConfirmedBy(widget.word, _input.text)) {
      setState(() => _error = "Rien n'a changé : écris d'abord ${widget.word}.");
      return _focus.requestFocus();
    }
    setState(() {
      _error = null;
      _busy = true;
    });
    final stopped = await widget.before?.call();
    if (!mounted) return;
    if (stopped != null) {
      return setState(() {
        _busy = false;
        _error = stopped;
      });
    }
    final result = await widget.erase();
    if (!mounted) return;
    setState(() => _busy = false);
    switch (result) {
      case Ok():
        widget.onDone();
      case Failed(:final failure):
        setState(() => _error = dataMessages[failure]);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      TextField(
        key: const Key('confirm-word'),
        controller: _input,
        focusNode: _focus,
        readOnly: _busy,
        autocorrect: false,
        enableSuggestions: false,
        textCapitalization: TextCapitalization.characters,
        textInputAction: TextInputAction.done,
        onSubmitted: (_) => _submit(),
        decoration: InputDecoration(
          labelText: 'Écris ${widget.word} pour confirmer',
          filled: true,
          fillColor: EcloColors.surface,
          border: const OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(16))),
        ),
      ),
      if (_error case final error?) ...[const SizedBox(height: 12), ErrorText(error)],
      const SizedBox(height: 16),
      FilledButton(
        onPressed: _busy ? null : _submit,
        style: FilledButton.styleFrom(
          backgroundColor: EcloColors.danger,
          foregroundColor: EcloColors.background,
          minimumSize: const Size.fromHeight(56),
          shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(16))),
          textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
        ),
        child: Text(_busy ? widget.busyLabel : widget.action),
      ),
    ],
  );
}
