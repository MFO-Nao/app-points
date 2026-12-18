"use client";

import { useState } from "react";
import AccessoryIcon from "@/components/creature/AccessoryIcon";
import { ACCESSORIES, SLOTS, type AccessoryId, type SlotId } from "@/config/game";
import { unlockedAccessories } from "@/domain/accessories";
import { wardrobeSlots } from "@/domain/wardrobe";

type WardrobeProps = {
  childName: string;
  total: number;
  /** Accessories the creature wears (chosen and unlocked). */
  worn: readonly AccessoryId[];
  onToggle: (id: AccessoryId) => void;
  error: string | null;
};

/**
 * The unlocked accessories, one slot at a time so that the creature stays in sight: a tap puts one
 * on in place of the other, or takes it off. What is still locked is a surprise: it is not shown.
 */
export default function Wardrobe({ childName, total, worn, onToggle, error }: WardrobeProps) {
  const groups = wardrobeSlots(total, SLOTS, ACCESSORIES);
  const latest = unlockedAccessories(total, ACCESSORIES).at(-1);
  // The slot the child opened. Forgotten when the last accessory changes, even when it is locked again
  // by a point undone: the wardrobe then opens on the slot of the last one.
  const [opened, setOpened] = useState<SlotId | null>(null);
  const [seen, setSeen] = useState(latest);
  if (latest !== seen) {
    setSeen(latest);
    setOpened(null);
  }
  if (!latest) return null;

  const openSlot = opened ?? latest.slot;
  const group = groups.find(({ slot }) => slot.id === openSlot);
  return (
    <section aria-labelledby="wardrobe-title" className="flex w-full flex-col gap-3">
      {/* The sheet is titled « Garde-robe »: the name stays for VoiceOver. */}
      <h2 id="wardrobe-title" className="sr-only">
        Accessoires
      </h2>
      {error && (
        <p role="alert" className="text-danger font-bold">
          {error}
        </p>
      )}
      <div role="group" aria-labelledby="wardrobe-title" className="grid grid-cols-4 gap-2">
        {groups.map(({ slot }) => (
          <button
            key={slot.id}
            type="button"
            aria-pressed={slot.id === openSlot}
            onClick={() => setOpened(slot.id)}
            className={`min-h-11 rounded-full font-bold active:scale-95 ${
              slot.id === openSlot ? "bg-foreground text-background" : "bg-surface"
            }`}
          >
            {slot.label}
          </button>
        ))}
      </div>
      <ul
        className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2"
        aria-label={`Accessoires de ${childName}`}
      >
        {group?.accessories.map(({ id, label }) => (
          <li key={id} data-accessory={id}>
            <button
              type="button"
              aria-pressed={worn.includes(id)}
              onClick={() => onToggle(id)}
              className={`bg-surface flex h-full min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-4 px-0.5 py-2 text-center text-xs font-bold active:scale-95 ${worn.includes(id) ? "border-foreground" : "border-transparent"}`}
            >
              <AccessoryIcon id={id} decorative className="size-11" />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
