import '../config/game.dart';
import 'accessories.dart';

// What a creature wears, what the wardrobe offers and how a tap changes the choice: the mirror of
// src/domain/wardrobe.ts. Only the choice is stored; unlocks are derived (ADR 0013).

/// The accessories chosen, in the order they were chosen. Unknown ids are dropped, and only the
/// last one of each slot is kept: outfits saved before slots existed may hold more.
List<Accessory> _chosen(List<String> chosen, List<Accessory> accessoryList) {
  final known = [
    for (final id in chosen)
      for (final accessory in accessoryList)
        if (accessory.id == id) accessory,
  ];
  return [
    for (final (index, accessory) in known.indexed)
      if (!known.skip(index + 1).any((other) => other.slot == accessory.slot)) accessory,
  ];
}

/// The accessories the creature wears: chosen and unlocked, in the order of [accessoryList]. A
/// chosen accessory locked again (a point undone) is not worn, but stays chosen.
List<Accessory> wornAccessories(
  List<String> chosen,
  int total, [
  List<Accessory> accessoryList = accessories,
]) {
  final known = _chosen(chosen, accessoryList);
  return [
    for (final accessory in unlockedAccessories(total, accessoryList))
      if (known.contains(accessory)) accessory,
  ];
}

/// The choice after a tap on [id]: taken off if chosen, put on otherwise, in place of the other
/// accessory of its slot.
List<String> toggleAccessory(
  List<String> chosen,
  String id, [
  List<Accessory> accessoryList = accessories,
]) {
  final known = _chosen(chosen, accessoryList);
  final tapped = accessoryList.where((accessory) => accessory.id == id).firstOrNull;
  final ids = known.map((accessory) => accessory.id);
  if (tapped == null) return ids.toList();
  if (known.contains(tapped)) return [...ids.where((other) => other != id)];
  return [
    for (final accessory in known)
      if (accessory.slot != tapped.slot) accessory.id,
    tapped.id,
  ];
}

/// A slot of the wardrobe and its unlocked accessories.
typedef WardrobeSlot = ({Slot slot, List<Accessory> accessories});

/// What the wardrobe shows: the unlocked accessories of each slot, without the empty slots.
List<WardrobeSlot> wardrobeSlots(
  int total, [
  List<Slot> slotList = slots,
  List<Accessory> accessoryList = accessories,
]) {
  final unlocked = unlockedAccessories(total, accessoryList);
  return [
    for (final slot in slotList)
      if (unlocked.where((one) => one.slot == slot.id).toList() case final group
          when group.isNotEmpty)
        (slot: slot, accessories: group),
  ];
}

/// « 1 accessoire », « 3 accessoires ».
String accessoriesCountText(int count) => '$count ${count < 2 ? 'accessoire' : 'accessoires'}';

/// Whether accessories were unlocked since the wardrobe was last opened on this phone ([seen], the
/// number unlocked then). Never opened on this phone: as soon as one is unlocked.
bool hasNewAccessories(int unlocked, int? seen) => unlocked > (seen ?? 0);
