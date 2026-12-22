import 'package:material_ui/material_ui.dart';

import '../../components/ui/buttons.dart';
import '../../components/ui/message_text.dart';
import '../../config/theme.dart';
import '../../data/missions_repository.dart';
import '../../domain/mission.dart';
import '../../domain/points_text.dart';

/// The mission of the bubble, first in « Maintenant » (ADR 0033): « ✓ Fait » once it is done, or
/// withdrawn after confirming; once its time is over, relaunched or closed. Its errors are written
/// in the card.
class MissionCard extends StatefulWidget {
  const MissionCard({
    super.key,
    required this.mission,
    required this.now,
    required this.busy,
    required this.bursting,
    required this.error,
    required this.canRelaunch,
    required this.onComplete,
    required this.onWithdraw,
    required this.onRelaunch,
  });

  final Mission mission;
  final DateTime now;

  /// The mission is being saved as done, relaunched, closed or withdrawn: the buttons wait.
  final bool busy;

  /// The mission was just done: while its bubble bursts, the buttons keep their place, hidden.
  final bool bursting;
  final String? error;

  /// The child has room for one more mission running: an expired one may be relaunched.
  final bool canRelaunch;
  final VoidCallback onComplete;
  final VoidCallback onWithdraw;
  final VoidCallback onRelaunch;

  @override
  State<MissionCard> createState() => _MissionCardState();
}

class _MissionCardState extends State<MissionCard> {
  var _confirming = false;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final mission = widget.mission;
    final expired = !widget.bursting && missionStatus(mission, widget.now) == MissionStatus.expired;
    final busy = widget.busy;
    final small = text.bodyMedium?.copyWith(
      fontWeight: FontWeight.w700,
      color: EcloTones.of(context).foreground.withValues(alpha: 0.7),
    );
    final actions = switch ((expired, _confirming)) {
      (true, _) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const SizedBox(height: 8),
          // Read by VoiceOver with its reason when it can do nothing.
          Semantics(
            enabled: widget.canRelaunch,
            hint: widget.canRelaunch
                ? null
                : "Assez de missions en cours : attends qu'une se termine pour relancer.",
            child: SecondaryButton(
              label: busy ? 'Un instant…' : 'Relancer',
              onPressed: busy || !widget.canRelaunch ? null : widget.onRelaunch,
            ),
          ),
          if (!widget.canRelaunch)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: ExcludeSemantics(
                child: Text(
                  "Assez de missions en cours : attends qu'une se termine pour relancer.",
                  textAlign: TextAlign.center,
                  style: small,
                ),
              ),
            ),
          Center(
            child: LinkButton(label: 'Fermer', onPressed: busy ? null : widget.onWithdraw),
          ),
        ],
      ),
      (false, true) => Column(
        children: [
          const SizedBox(height: 8),
          Text(
            'Retirer cette mission ? Aucun point ne bouge.',
            textAlign: TextAlign.center,
            style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
          ),
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 12,
            children: [
              LinkButton(
                label: busy ? 'Retrait…' : 'Oui, retirer',
                onPressed: busy ? null : widget.onWithdraw,
              ),
              LinkButton(
                label: 'Garder',
                onPressed: busy ? null : () => setState(() => _confirming = false),
              ),
            ],
          ),
        ],
      ),
      (false, false) => Row(
        children: [
          Expanded(
            child: Align(
              alignment: Alignment.centerLeft,
              child: LinkButton(
                label: 'Retirer la mission',
                onPressed: busy ? null : () => setState(() => _confirming = true),
              ),
            ),
          ),
          Semantics(
            label: busy ? null : 'Fait : mission accomplie',
            excludeSemantics: !busy,
            button: true,
            child: FilledButton(
              key: const Key('mission-done'),
              onPressed: busy ? null : widget.onComplete,
              style: FilledButton.styleFrom(
                backgroundColor: EcloTones.of(context).foreground,
                foregroundColor: EcloTones.of(context).background,
                minimumSize: const Size(96, 48),
                shape: const StadiumBorder(),
                textStyle: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
              ),
              child: Text(busy ? 'Bravo…' : '✓ Fait'),
            ),
          ),
        ],
      ),
    };
    return Semantics(
      container: true,
      label: 'Mission à faire',
      explicitChildNodes: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: EcloTones.of(context).surface,
          borderRadius: BorderRadius.all(Radius.circular(24)),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                expired ? 'Le temps est passé' : 'Mission accomplie ?',
                style: text.titleMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
              Text('${mission.title} · ${pointsText(mission.points)}', style: small),
              // Kept in place while the bubble bursts, so nothing below moves.
              Visibility.maintain(visible: !widget.bursting, child: actions),
              if (widget.error case final error?) ...[const SizedBox(height: 4), ErrorText(error)],
            ],
          ),
        ),
      ),
    );
  }
}
