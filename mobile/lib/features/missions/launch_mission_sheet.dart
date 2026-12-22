import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/missions_repository.dart';
import '../../domain/gift.dart';
import '../../domain/mission.dart';
import '../points/points_slider.dart';

/// The duration chosen at first: the one in the middle of those the game offers.
final firstDuration = missionDurationsMinutes[missionDurationsMinutes.length ~/ 2];

/// Opens « Lancer une mission », starting afresh: what to do, how long, how many points. [launch]
/// sends it and returns why it failed, or null once saved: the sheet then closes, and stays open on
/// a failure, to try again.
Future<void> showLaunchMissionSheet(
  BuildContext context, {
  required Color color,
  required Future<String?> Function(NewMission mission) launch,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  backgroundColor: EcloColors.background,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
  ),
  builder: (_) => LaunchMissionSheet(color: color, launch: launch),
);

class LaunchMissionSheet extends StatefulWidget {
  const LaunchMissionSheet({super.key, required this.color, required this.launch});

  final Color color;
  final Future<String?> Function(NewMission mission) launch;

  @override
  State<LaunchMissionSheet> createState() => _LaunchMissionSheetState();
}

class _LaunchMissionSheetState extends State<LaunchMissionSheet> {
  final _title = TextEditingController();
  final _titleFocus = FocusNode();
  var _duration = firstDuration;
  var _points = defaultPointsPerGift;
  var _busy = false;

  // Nothing is said before the first attempt; then the message follows what is typed.
  var _tried = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _title.addListener(() {
      if (_tried) setState(() {});
    });
  }

  @override
  void dispose() {
    _title.dispose();
    _titleFocus.dispose();
    super.dispose();
  }

  Future<void> _launch() async {
    // Set at once: a quick double tap launches the mission only once.
    if (_busy) return;
    setState(() => _tried = true);
    if (!isReason(_title.text)) return _titleFocus.requestFocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    final error = await widget.launch(
      NewMission(title: normalizeReason(_title.text), points: _points, durationMinutes: _duration),
    );
    if (!mounted) return;
    if (error == null) return Navigator.of(context).pop();
    // Nothing was saved: what was chosen stays, to try again.
    setState(() {
      _busy = false;
      _error = error;
    });
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final titleError = _tried && !isReason(_title.text)
        ? 'Écris la mission, en $reasonMaxLength caractères au plus.'
        : null;
    return PopScope(
      // While the mission is sent, the sheet waits for the answer.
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
                        'Lancer une mission',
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
              TextField(
                controller: _title,
                focusNode: _titleFocus,
                readOnly: _busy,
                autocorrect: true,
                textCapitalization: TextCapitalization.sentences,
                textInputAction: TextInputAction.done,
                decoration: InputDecoration(
                  labelText: 'Mission',
                  hintText: 'Par exemple : ranger ta chambre',
                  errorText: titleError,
                  errorMaxLines: 2,
                  filled: true,
                  fillColor: EcloColors.surface,
                  border: const OutlineInputBorder(
                    borderRadius: BorderRadius.all(Radius.circular(16)),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Semantics(
                header: true,
                child: Text(
                  'Temps',
                  style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final minutes in missionDurationsMinutes)
                    ChoiceChip(
                      label: Text(durationLabel(minutes)),
                      selected: _duration == minutes,
                      onSelected: _busy ? null : (_) => setState(() => _duration = minutes),
                      showCheckmark: false,
                      materialTapTargetSize: MaterialTapTargetSize.padded,
                      labelStyle: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: _duration == minutes ? EcloColors.background : EcloColors.foreground,
                      ),
                      selectedColor: EcloColors.foreground,
                      backgroundColor: EcloColors.surface,
                      shape: const StadiumBorder(),
                      side: BorderSide.none,
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                    ),
                ],
              ),
              const SizedBox(height: 16),
              PointsSlider(
                points: _points,
                max: maxPointsPerGift,
                color: widget.color,
                onChanged: _busy ? null : (points) => setState(() => _points = points),
              ),
              if (_error != null) ...[const SizedBox(height: 16), ErrorText(_error!)],
              const SizedBox(height: 24),
              PrimaryButton(label: _busy ? 'Envoi…' : 'Lancer', onPressed: _busy ? null : _launch),
            ],
          ),
        ),
      ),
    );
  }
}
