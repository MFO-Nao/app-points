"use client";

import { SPECIES, type PaletteId, type SpeciesId } from "@/config/game";
import EggPortrait from "./EggPortrait";

/**
 * The game's eggs, drawn in the chosen color; one is always chosen. Only the kind of egg is told,
 * never the species inside.
 */
export default function EggPicker({
  value,
  color,
  onChange,
}: {
  value: SpeciesId;
  color: PaletteId;
  onChange: (species: SpeciesId) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p id="egg-label" className="font-bold">
        Type d&apos;œuf
      </p>
      <div role="radiogroup" aria-labelledby="egg-label" className="grid grid-cols-3 gap-3">
        {SPECIES.map(({ id, eggLabel }) => {
          const checked = id === value;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={eggLabel}
              onClick={() => onChange(id)}
              className={`bg-surface relative min-h-11 rounded-3xl border-4 p-1 active:scale-95 ${
                checked ? "border-foreground" : "border-white"
              }`}
            >
              <span aria-hidden="true">
                <EggPortrait species={id} color={color} />
                {checked && (
                  <span
                    data-testid="chosen-egg"
                    className="bg-foreground text-background absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full text-sm font-extrabold"
                  >
                    ✓
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
