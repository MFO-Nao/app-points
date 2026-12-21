import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../components/creature/accessory_icon.dart';
import '../../components/ui/message_text.dart';
import '../../config/game.dart';
import '../../config/theme.dart';
import '../../data/children_repository.dart';
import '../../data/wardrobe_seen.dart';
import '../../domain/accessories.dart';
import '../../domain/wardrobe.dart';
import '../children/children_store.dart';

/// Why an outfit could not be saved: the creature is back in its previous outfit.
const wardrobeMessages = {
  DataFailure.network: "Pas de connexion : la tenue n'est pas enregistrée. Réessaie.",
  DataFailure.unknown: "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
};

/// Opens the wardrobe from « ＋ » (ADR 0013, 0033): the unlocked accessories, one slot at a time.
/// The creature stays in sight above the sheet, and is dressed as the tiles are touched.
Future<void> showWardrobeSheet(
  BuildContext context, {
  required ChildrenStore store,
  required String childId,
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  // Light, so the creature above stays bright while it is dressed.
  barrierColor: EcloColors.foreground.withValues(alpha: 0.12),
  backgroundColor: EcloColors.background,
  shape: const RoundedRectangleBorder(
    borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
  ),
  builder: (_) => WardrobeSheet(store: store, childId: childId),
);

class WardrobeSheet extends ConsumerStatefulWidget {
  const WardrobeSheet({super.key, required this.store, required this.childId});

  final ChildrenStore store;
  final String childId;

  @override
  ConsumerState<WardrobeSheet> createState() => _WardrobeSheetState();
}

class _WardrobeSheetState extends ConsumerState<WardrobeSheet> {
  /// The slot the child opened. Forgotten when the last accessory unlocked changes: the wardrobe
  /// then opens on its slot.
  String? _opened;
  Accessory? _latest;
  String? _error;

  @override
  void initState() {
    super.initState();
    widget.store.addListener(_markSeen);
    // Once the sheet is built: the screen behind listens to what is seen.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _markSeen();
    });
  }

  @override
  void dispose() {
    widget.store.removeListener(_markSeen);
    super.dispose();
  }

  (Child, int)? get _child => switch (widget.store.state) {
    final ChildrenReady ready => switch (ready.children.where((c) => c.id == widget.childId)) {
      final found when found.isNotEmpty => (found.first, ready.totalOf(found.first)),
      _ => null,
    },
    _ => null,
  };

  /// What shows in the open wardrobe is seen: the dot on « ＋ » goes away.
  void _markSeen() {
    if (_child case (final child, final total)) {
      ref.read(wardrobeSeenProvider).mark(child.id, unlockedAccessories(total).length);
    }
  }

  Future<void> _toggle(Child child, String id) async {
    setState(() => _error = null);
    final failure = await widget.store.dress(child.id, toggleAccessory(child.accessories, id));
    if (mounted && failure != null) setState(() => _error = wardrobeMessages[failure]);
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return ListenableBuilder(
      listenable: widget.store,
      builder: (context, _) {
        final found = _child;
        final groups = found == null ? const <WardrobeSlot>[] : wardrobeSlots(found.$2);
        final latest = found == null ? null : unlockedAccessories(found.$2).lastOrNull;
        if (!identical(latest, _latest)) {
          _latest = latest;
          _opened = null;
        }
        final open = _opened ?? latest?.slot;
        final group = groups.where((g) => g.slot.id == open).firstOrNull;
        final worn = found == null
            ? const <Accessory>[]
            : wornAccessories(found.$1.accessories, found.$2);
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
                        'Garde-robe',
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
              Flexible(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.only(right: 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (_error case final error?) ...[
                        const SizedBox(height: 8),
                        ErrorText(error),
                      ],
                      const SizedBox(height: 12),
                      if (found == null || groups.isEmpty)
                        Text('Les accessoires arrivent avec les points.', style: text.bodyLarge)
                      else ...[
                        Row(
                          children: [
                            for (final (index, g) in groups.indexed) ...[
                              if (index > 0) const SizedBox(width: 8),
                              Expanded(
                                child: _SlotChip(
                                  label: g.slot.label,
                                  selected: g.slot.id == open,
                                  onTap: () => setState(() => _opened = g.slot.id),
                                ),
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 12),
                        Semantics(
                          container: true,
                          label: 'Accessoires de ${found.$1.firstName}',
                          explicitChildNodes: true,
                          // Tiles of a row keep one height, even when a name takes two lines.
                          child: IntrinsicHeight(
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                for (final accessory
                                    in group?.accessories ?? const <Accessory>[]) ...[
                                  Expanded(
                                    child: _AccessoryTile(
                                      accessory: accessory,
                                      worn: worn.contains(accessory),
                                      onTap: () => _toggle(found.$1, accessory.id),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                ],
                                // Room for the four accessories of a slot, tiles keep their size.
                                for (var i = group?.accessories.length ?? 0; i < 4; i++) ...[
                                  const Expanded(child: SizedBox()),
                                  const SizedBox(width: 8),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// A slot of the wardrobe: pressed when open.
class _SlotChip extends StatelessWidget {
  const _SlotChip({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    selected: selected,
    child: FilledButton(
      onPressed: onTap,
      style: FilledButton.styleFrom(
        backgroundColor: selected ? EcloColors.foreground : EcloColors.surface,
        foregroundColor: selected ? EcloColors.background : EcloColors.foreground,
        minimumSize: const Size.fromHeight(44),
        padding: const EdgeInsets.symmetric(horizontal: 4),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
      child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis),
    ),
  );
}

/// An accessory to put on or take off, framed while worn.
class _AccessoryTile extends StatelessWidget {
  const _AccessoryTile({required this.accessory, required this.worn, required this.onTap});

  final Accessory accessory;
  final bool worn;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    toggled: worn,
    label: accessory.label,
    excludeSemantics: true,
    onTap: onTap,
    child: Material(
      color: EcloColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: worn ? EcloColors.foreground : Colors.transparent, width: 3),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: ValueKey('accessory-${accessory.id}'),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 96),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 8),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                AccessoryIcon(accessory.id),
                const SizedBox(height: 4),
                Text(
                  accessory.label,
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
