"use client";

import { PALETTES, type PaletteId } from "@/config/game";

/** The game's palettes as large round buttons; one is always chosen. */
export default function ColorPicker({
  value,
  onChange,
}: {
  value: PaletteId;
  onChange: (color: PaletteId) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p id="color-label" className="font-bold">
        Couleur de l&apos;œuf
      </p>
      <div role="radiogroup" aria-labelledby="color-label" className="grid grid-cols-6 gap-2">
        {PALETTES.map((palette) => {
          const checked = palette.id === value;
          return (
            <button
              key={palette.id}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={palette.label}
              onClick={() => onChange(palette.id)}
              className={`aspect-square min-h-11 w-full rounded-full border-4 active:scale-95 ${
                checked ? "border-foreground" : "border-white"
              }`}
              style={{ backgroundColor: palette.body }}
            />
          );
        })}
      </div>
    </div>
  );
}
