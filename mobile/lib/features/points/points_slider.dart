import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';
import '../../domain/points_text.dart';

/// How many points to give: a slider to get there fast, from 1 to [max], and a button on each side
/// to stop on the exact number, since one point is narrower than a finger.
class PointsSlider extends StatelessWidget {
  const PointsSlider({
    super.key,
    required this.points,
    required this.max,
    required this.color,
    required this.onChanged,
  });

  final int points;
  final int max;
  final Color color;

  /// Null while the points are being sent: nothing moves.
  final ValueChanged<int>? onChanged;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final change = onChanged;
    Widget step(String label, String tooltip, int to) => IconButton(
      tooltip: tooltip,
      constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
      style: IconButton.styleFrom(backgroundColor: EcloColors.surface),
      onPressed: change == null || to < 1 || to > max ? null : () => change(to),
      icon: Text(label, style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800)),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Expanded(
              child: Text(
                'Nombre de points',
                style: text.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
            ),
            // The slider itself tells VoiceOver its value.
            ExcludeSemantics(
              child: Text(
                pointsText(points),
                style: text.headlineMedium?.copyWith(fontWeight: FontWeight.w800),
              ),
            ),
          ],
        ),
        Row(
          children: [
            step('−', 'Un point de moins', points - 1),
            Expanded(
              child: Slider(
                value: points.toDouble(),
                min: 1,
                max: max.toDouble(),
                divisions: max > 1 ? max - 1 : null,
                activeColor: color,
                label: pointsText(points),
                semanticFormatterCallback: (value) => pointsText(value.round()),
                onChanged: change == null ? null : (value) => change(value.round()),
              ),
            ),
            step('+', 'Un point de plus', points + 1),
          ],
        ),
      ],
    );
  }
}
