"use client";

import AccessoryIcon from "@/components/creature/AccessoryIcon";
import { ACCESSORIES, type AccessoryId } from "@/config/game";
import { unlockedAccessories } from "@/domain/accessories";

type WardrobeProps = {
  childName: string;
  total: number;
  /** Accessories the creature wears (chosen and unlocked). */
  worn: readonly AccessoryId[];
  onToggle: (id: AccessoryId) => void;
  error: string | null;
};

/**
 * Every accessory of the game: unlocked ones are put on and taken off with a tap; locked ones
 * show the total that unlocks them.
 */
export default function Wardrobe({ childName, total, worn, onToggle, error }: WardrobeProps) {
  const unlocked = unlockedAccessories(total, ACCESSORIES);
  return (
    <section aria-labelledby="wardrobe-title" className="flex w-full flex-col gap-2">
      <h2 id="wardrobe-title" className="text-lg font-bold">
        Accessoires
      </h2>
      {error && (
        <p role="alert" className="text-danger font-bold">
          {error}
        </p>
      )}
      <ul className="grid grid-cols-3 gap-2" aria-label={`Accessoires de ${childName}`}>
        {ACCESSORIES.map((accessory) => {
          const isUnlocked = unlocked.includes(accessory);
          const isWorn = worn.includes(accessory.id);
          return (
            <li key={accessory.id} data-accessory={accessory.id}>
              {isUnlocked ? (
                <button
                  type="button"
                  aria-pressed={isWorn}
                  onClick={() => onToggle(accessory.id)}
                  className={`flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border-4 bg-white p-2 text-center text-xs font-bold active:scale-95 ${isWorn ? "border-foreground" : "border-transparent"}`}
                >
                  <AccessoryIcon id={accessory.id} decorative className="size-11" />
                  {accessory.label}
                </button>
              ) : (
                <div
                  role="img"
                  aria-label={`${accessory.label}, verrouillé, à ${accessory.threshold} points`}
                  className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-4 border-transparent bg-white/50 p-2 text-center text-xs font-bold"
                >
                  <AccessoryIcon
                    id={accessory.id}
                    decorative
                    className="size-11 opacity-30 grayscale"
                  />
                  <span className="text-foreground/60" data-testid="threshold">
                    {accessory.threshold} pts
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
