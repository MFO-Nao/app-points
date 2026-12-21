import 'package:material_ui/material_ui.dart';

import '../../components/creature/accessory_icon.dart';
import '../../components/creature/drawing.dart' show CreatureColors;
import '../../components/ui/buttons.dart';
import '../../config/game.dart';

/// How long a new accessory takes to pop in before its name shows.
const accessoryDuration = Duration(milliseconds: 900);

/// Full-screen announcement of a new accessory (ADR 0012), as the web app's AccessoryCelebration.
/// Any tap closes it. With « Réduire les animations », everything shows at once.
class AccessoryCelebration extends StatefulWidget {
  const AccessoryCelebration({
    super.key,
    required this.accessory,
    required this.palette,
    required this.onClose,
  });

  final Accessory accessory;
  final Palette palette;
  final VoidCallback onClose;

  @override
  State<AccessoryCelebration> createState() => _AccessoryCelebrationState();
}

class _AccessoryCelebrationState extends State<AccessoryCelebration>
    with SingleTickerProviderStateMixin {
  late final _clock = AnimationController(vsync: this, duration: accessoryDuration);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _clock.value = 1;
    } else if (_clock.isDismissed) {
      _clock.forward();
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  Animation<double> _between(double begin, double end, [Curve curve = Curves.easeOut]) =>
      CurvedAnimation(
        parent: _clock,
        curve: Interval(begin, end, curve: curve),
      );

  @override
  Widget build(BuildContext context) {
    final colors = CreatureColors(widget.palette);
    final text = Theme.of(context).textTheme;
    return Semantics(
      scopesRoute: true,
      explicitChildNodes: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        // VoiceOver closes it with « Continuer ».
        excludeFromSemantics: true,
        onTap: widget.onClose,
        child: ColoredBox(
          color: colors.light,
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  const Spacer(),
                  Semantics(
                    container: true,
                    header: true,
                    namesRoute: true,
                    liveRegion: true,
                    child: Text(
                      'Nouvel accessoire !',
                      textAlign: TextAlign.center,
                      style: text.headlineMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: colors.dark,
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  ScaleTransition(
                    scale: Tween(begin: 0.4, end: 1.0).animate(_between(0, 0.7, Curves.elasticOut)),
                    child: AccessoryIcon(widget.accessory.id, size: 200),
                  ),
                  const SizedBox(height: 16),
                  FadeTransition(
                    opacity: _between(0.45, 1),
                    child: Semantics(
                      container: true,
                      child: Text(
                        widget.accessory.label,
                        key: const Key('celebration-accessory'),
                        textAlign: TextAlign.center,
                        style: text.displaySmall?.copyWith(
                          fontWeight: FontWeight.w800,
                          color: colors.dark,
                        ),
                      ),
                    ),
                  ),
                  const Spacer(),
                  SecondaryButton(label: 'Continuer', onPressed: widget.onClose),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
