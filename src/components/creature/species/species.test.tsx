import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ACCESSORIES,
  PALETTES,
  SPECIES,
  STAGES,
  type AccessoryId,
  type PaletteId,
  type SpeciesId,
  type StageId,
} from "@/config/game";
import Creature from "../Creature";
import HatchingEgg from "../HatchingEgg";

/** Parts that tell a species and its stages apart: at each stage, those listed and no other. */
const PARTS: Record<SpeciesId, Record<StageId, string[]>> = {
  feline: {
    egg: ["egg-tuft", "egg-stripes"],
    baby: ["chest", "tuft"],
    small: ["chest", "tuft"],
    big: ["chest", "tuft", "cheek-fur", "lashes"],
    adult: ["chest", "tuft", "cheek-fur", "lashes"],
  },
  dragon: {
    egg: ["egg-scales"],
    baby: ["belly", "arms", "crest"],
    small: ["belly", "arms", "crest", "horns"],
    big: ["belly", "arms", "crest", "horns", "tail-crest", "lashes"],
    adult: ["belly", "arms", "crest", "horns", "tail-crest", "lashes"],
  },
  fawn: {
    egg: ["egg-sprout", "egg-dots"],
    baby: ["spots", "tuft"],
    small: ["spots", "tuft", "chest", "antlers"],
    big: ["spots", "tuft", "chest", "antlers", "lashes"],
    adult: ["spots", "tuft", "chest", "antlers", "lashes"],
  },
};
const COMMON_PARTS = ["body", "head", "eyes", "ears", "feet", "tail", "mouth", "cheeks"];
/** Never again on a species: what made the V2 look cross. */
const UNWANTED_PARTS = ["wings", "mane", "back-mane", "brows", "eyelids", "fang"];
const ALL_PARTS = [
  ...new Set([
    ...Object.values(PARTS).flatMap((stages) => Object.values(stages).flat()),
    ...COMMON_PARTS,
    ...UNWANTED_PARTS,
    "egg-crack",
  ]),
];

function render(species: SpeciesId, stage: StageId, color: PaletteId = "mint", cracked = false) {
  return renderToStaticMarkup(
    <Creature species={species} stage={stage} color={color} cracked={cracked} />,
  );
}

const hasPart = (svg: string, part: string) => svg.includes(`data-part="${part}"`);

describe.each(SPECIES)("$id", (species) => {
  const hatched = STAGES.slice(1);

  it.each(STAGES)("draws the $id stage in every color", (stage) => {
    const isEgg = stage.id === "egg";
    const expected = [...PARTS[species.id][stage.id], ...(isEgg ? [] : COMMON_PARTS)];
    for (const palette of PALETTES) {
      const svg = render(species.id, stage.id, palette.id);
      for (const tone of [palette.body, palette.dark, palette.light]) expect(svg).toContain(tone);
      for (const part of ALL_PARTS) {
        expect(hasPart(svg, part), `${part} at ${stage.id}`).toBe(expected.includes(part));
      }
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });

  it("names its egg before hatching, and the species only after", () => {
    for (const cracked of [false, true]) {
      const egg = render(species.id, "egg", "mint", cracked);
      const label = /aria-label="([^"]+)"/.exec(egg)?.[1];
      expect(label).toBe(
        `Créature menthe, stade œuf, ${species.eggLabel.toLowerCase()}${cracked ? ", œuf qui va bientôt éclore" : ""}`,
      );
    }
    for (const stage of hatched) {
      expect(render(species.id, stage.id)).toContain(
        `aria-label="Créature menthe, stade ${stage.label.toLowerCase()}, ${species.label.toLowerCase()}"`,
      );
    }
  });

  it("cracks its egg when hatching is near, and only then", () => {
    expect(hasPart(render(species.id, "egg", "mint", true), "egg-crack")).toBe(true);
    expect(hasPart(render(species.id, "baby", "mint", true), "egg-crack")).toBe(false);
  });

  it("blinks at every stage after the egg", () => {
    for (const stage of hatched) {
      expect(render(species.id, stage.id), stage.id).toMatch(
        /<g data-part="pupils" class="[^"]*pupils/,
      );
    }
  });

  it("looks different at every stage, and never gets smaller once hatched", () => {
    const drawings = hatched.map((stage) => render(species.id, stage.id));
    const bodies = drawings.map((svg) => /data-part="body"[^>]*><path d="([^"]+)"/.exec(svg)?.[1]);
    expect(new Set(bodies).size).toBe(hatched.length);
    const scales = drawings.map((svg) => Number(/scale\(([\d.]+)\)/.exec(svg)?.[1]));
    expect(scales).toEqual([...scales].sort((a, b) => a - b));
  });

  it("gives each shape its own clip, so creatures can share a screen", () => {
    const ids = [...render(species.id, "adult").matchAll(/<clipPath id="([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("hatches from its own egg, without telling the species", () => {
    const svg = renderToStaticMarkup(<HatchingEgg species={species.id} color="sky" />);
    expect(svg).toContain(
      `aria-label="Éclosion de la créature ciel, ${species.eggLabel.toLowerCase()}"`,
    );
    for (const part of [...PARTS[species.id].egg, ...PARTS[species.id].baby]) {
      expect(hasPart(svg, part), part).toBe(true);
    }
  });
});

describe.each(SPECIES)("$id wearing accessories", (species) => {
  const dressed = (stage: StageId, accessories: AccessoryId[]) =>
    renderToStaticMarkup(
      <Creature species={species.id} stage={stage} color="mint" accessories={accessories} />,
    );
  const worn = (svg: string) =>
    [...svg.matchAll(/data-accessory="([^"]+)"/g)].map((match) => match[1]);
  const all = ACCESSORIES.map(({ id }) => id);

  it.each(ACCESSORIES)("wears and names $id at every stage after the egg", ({ id, label }) => {
    for (const stage of STAGES.slice(1)) {
      const svg = dressed(stage.id, [id]);
      expect(worn(svg)).toEqual([id]);
      expect(svg).toContain(`, ${species.label.toLowerCase()}, avec ${label.toLowerCase()}"`);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });

  it("wears nothing in its egg, nor when nothing is chosen", () => {
    const egg = dressed("egg", all);
    expect(worn(egg)).toEqual([]);
    expect(egg).not.toContain(", avec ");
    expect(worn(dressed("adult", []))).toEqual([]);
  });

  it("tucks its tuft under a hat, and only then", () => {
    const tuft = species.id === "dragon" ? "crest" : "tuft";
    for (const { id, slot } of ACCESSORIES) {
      expect(hasPart(dressed("adult", [id]), tuft), id).toBe(slot !== "head");
    }
  });

  it("draws what goes on the neck under the head, everything else over it", () => {
    for (const stage of STAGES.slice(1)) {
      const svg = dressed(stage.id, all);
      const head = svg.indexOf('data-part="head"');
      for (const { id, slot } of ACCESSORIES) {
        const isOver = svg.indexOf(`data-accessory="${id}"`) > head;
        expect(isOver, `${id} at ${stage.id}`).toBe(slot !== "neck");
      }
    }
  });
});

describe("species", () => {
  it("have eggs with different outlines", () => {
    const outlines = SPECIES.map(
      ({ id }) =>
        /<clipPath id="[^"]+-shell"><path d="([^"]+)"/.exec(
          renderToStaticMarkup(<HatchingEgg species={id} color="mint" />),
        )?.[1],
    );
    expect(new Set(outlines).size).toBe(SPECIES.length);
    expect(outlines).not.toContain(undefined);
  });

  it("rejects an unknown species", () => {
    const unknown = "unicorn" as SpeciesId;
    expect(() => render(unknown, "baby")).toThrow("Unknown creature species");
    expect(() => renderToStaticMarkup(<HatchingEgg species={unknown} color="mint" />)).toThrow(
      "Unknown creature species",
    );
  });
});
