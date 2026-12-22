import 'package:material_ui/material_ui.dart';

import '../../config/theme.dart';

/// The actions under the thumb (ADR 0033), fixed at the bottom of the child's screen while it
/// scrolls: giving points first, and « ＋ » for what the parent prepares.
class ActionBar extends StatelessWidget {
  const ActionBar({super.key, required this.onGive, required this.onPrepare, this.dot = false});

  final VoidCallback onGive;
  final VoidCallback onPrepare;

  /// Something new behind « ＋ » (an accessory unlocked), shown as a dot.
  final bool dot;

  @override
  Widget build(BuildContext context) {
    const shape = RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(16)));
    const label = TextStyle(fontSize: 18, fontWeight: FontWeight.w800);
    return ColoredBox(
      color: EcloTones.of(context).background,
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 16),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 0),
          child: Row(
            children: [
              Expanded(
                child: FilledButton(
                  onPressed: onGive,
                  style: FilledButton.styleFrom(
                    backgroundColor: EcloTones.of(context).foreground,
                    foregroundColor: EcloTones.of(context).background,
                    minimumSize: const Size.fromHeight(56),
                    shape: shape,
                    textStyle: label,
                  ),
                  child: const Text('Donner des points'),
                ),
              ),
              const SizedBox(width: 12),
              Semantics(
                label: 'Préparer : mission, routines, garde-robe${dot ? ', du nouveau' : ''}',
                button: true,
                excludeSemantics: true,
                onTap: onPrepare,
                child: OutlinedButton(
                  onPressed: onPrepare,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: EcloTones.of(context).foreground,
                    minimumSize: const Size(56, 56),
                    padding: EdgeInsets.zero,
                    shape: shape,
                    side: BorderSide(color: EcloTones.of(context).foreground, width: 2),
                    textStyle: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
                  ),
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      const Text('+'),
                      if (dot) const Positioned(top: -2, right: -14, child: NewDot()),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The dot that tells something new. Decorative: the text next to it says it.
class NewDot extends StatelessWidget {
  const NewDot({super.key});

  @override
  Widget build(BuildContext context) => Container(
    key: const Key('new-dot'),
    width: 14,
    height: 14,
    decoration: BoxDecoration(
      color: EcloTones.of(context).danger,
      shape: BoxShape.circle,
      border: Border.all(color: EcloTones.of(context).background, width: 2),
    ),
  );
}

/// A line of « Préparer »: what it opens, and its state, read by VoiceOver after the name.
class PrepareItem {
  const PrepareItem({
    required this.label,
    required this.state,
    required this.onOpen,
    this.blocked,
    this.dot = false,
  });
  final String label;
  final String state;

  /// Why it does nothing now, if so: told as its state, it stays in reach of VoiceOver.
  final String? blocked;

  /// Something new behind it, shown as a dot: the state says it to VoiceOver.
  final bool dot;
  final VoidCallback onOpen;
}

/// What the parent prepares for the child, behind « ＋ »: a mission, the routines, the wardrobe.
/// Each line tells its state, and opens its own sheet once this one is closed.
Future<void> showPrepareSheet(BuildContext context, List<PrepareItem> items) =>
    showModalBottomSheet<void>(
      context: context,
      // As tall as its lines need, scrolling past the top of the screen with large text.
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: EcloTones.of(context).background,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (context) {
        final text = Theme.of(context).textTheme;
        return Padding(
          padding: const EdgeInsets.fromLTRB(24, 16, 16, 24),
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
                        'Préparer',
                        style: text.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Fermer',
                    constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Flexible(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final item in items)
                        Padding(
                          padding: const EdgeInsets.only(right: 8, bottom: 8),
                          child: _PrepareLine(
                            item: item,
                            onOpen: () {
                              Navigator.of(context).pop();
                              item.onOpen();
                            },
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );

class _PrepareLine extends StatelessWidget {
  const _PrepareLine({required this.item, required this.onOpen});

  final PrepareItem item;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final blocked = item.blocked;
    return Semantics(
      button: true,
      enabled: blocked == null,
      label: item.label,
      value: blocked ?? item.state,
      excludeSemantics: true,
      onTap: blocked == null ? onOpen : null,
      child: Opacity(
        opacity: blocked == null ? 1 : 0.6,
        child: Material(
          color: EcloTones.of(context).foreground.withValues(alpha: 0.05),
          borderRadius: BorderRadius.circular(16),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: blocked == null ? onOpen : null,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 56),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                // The state under the name: both stay whole, whatever the text size.
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            item.label,
                            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                          ),
                        ),
                        if (item.dot) ...[const SizedBox(width: 8), const NewDot()],
                      ],
                    ),
                    if ((blocked ?? item.state).isNotEmpty)
                      Text(
                        blocked ?? item.state,
                        style: TextStyle(
                          fontSize: 14,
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
      ),
    );
  }
}
