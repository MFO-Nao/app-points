import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';
import '../../data/missions_repository.dart';
import '../../domain/mission.dart';

/// The child's other missions, a line each, last in « Maintenant » (ADR 0033): a tap shows one in
/// the bubble.
class OtherMissions extends StatelessWidget {
  const OtherMissions({super.key, required this.missions, required this.now, required this.onShow});

  final List<Mission> missions;
  final DateTime now;
  final ValueChanged<String> onShow;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Semantics(
      container: true,
      label: 'Autres missions',
      explicitChildNodes: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final mission in missions)
            Padding(padding: const EdgeInsets.only(top: 8), child: _line(context, text, mission)),
        ],
      ),
    );
  }

  Widget _line(BuildContext context, TextTheme text, Mission mission) {
    final state = missionStatus(mission, now) == MissionStatus.expired
        ? 'temps passé'
        : remainingText(mission.endsAt, now);
    return Semantics(
      button: true,
      label: '${mission.title}, $state',
      excludeSemantics: true,
      onTap: () => onShow(mission.id),
      child: Material(
        color: EcloTones.of(context).surface,
        borderRadius: BorderRadius.circular(24),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => onShow(mission.id),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      mission.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: text.bodyLarge?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Text(
                    state,
                    style: text.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: EcloTones.of(context).foreground.withValues(alpha: 0.7),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
