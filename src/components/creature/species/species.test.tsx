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

describe.each(SPECIES)("$id asleep", (species) => {
  const asleep = (stage: StageId, accessories: AccessoryId[] = []) =>
    renderToStaticMarkup(
      <Creature
        species={species.id}
        stage={stage}
        color="mint"
        accessories={accessories}
        asleep="Léa"
      />,
    );
  const count = (svg: string, part: string) => svg.split(`data-part="${part}"`).length - 1;
  const hatched = STAGES.slice(1);

  it.each(hatched)("lies on its belly at the $id stage, eyes closed, in the frame", (stage) => {
    const svg = asleep(stage.id);
    expect(svg).toContain('aria-label="Léa dort. Créature menthe');
    for (const part of ["asleep", "resting-head", "closed-eyes", "paws", "hind-leg", "tail", "zzz"])
      expect(hasPart(svg, part), part).toBe(true);
    // Never standing: no open eyes, no standing body nor its frame shadow.
    for (const part of ["pupils", "feet", "arms", "chest"])
      expect(hasPart(svg, part), part).toBe(false);
    expect(count(svg, "shadow")).toBe(1);
    expect(svg).not.toMatch(/NaN|undefined/);
    // Its long shadow (as long as the creature lying down) stays inside the 280 wide frame.
    const scale = Number(/translate\(140 226\) scale\(([\d.]+)\)/.exec(svg)?.[1]);
    const [cx, rx] = [
      /data-part="shadow" cx="([-\d.]+)"/,
      /data-part="shadow" cx="[-\d.]+" cy="2" rx="([\d.]+)"/,
    ].map((pattern) => Number(pattern.exec(svg)?.[1]));
    expect(140 + (cx - rx) * scale).toBeGreaterThanOrEqual(0);
    expect(140 + (cx + rx) * scale).toBeLessThanOrEqual(280);
  });

  it("keeps its marks: crests and fins, spots, or a smooth back", () => {
    const adult = asleep("adult");
    expect(count(adult, "spines") > 0).toBe(species.id === "dragon");
    expect(count(adult, "spot") > 0).toBe(species.id === "fawn");
  });

  it("grows its lying body with its stages", () => {
    const widths = hatched.map((stage) =>
      Number(/data-part="shadow" cx="[-\d.]+" cy="2" rx="([\d.]+)"/.exec(asleep(stage.id))?.[1]),
    );
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(new Set(widths).size).toBe(hatched.length);
  });

  it("keeps wearing what goes on its head and face, and hides what goes on its neck", () => {
    const all = ACCESSORIES.map(({ id }) => id);
    for (const stage of hatched) {
      const worn = [...asleep(stage.id, all).matchAll(/data-accessory="([^"]+)"/g)].map(
        (match) => match[1],
      );
      expect(worn.sort(), stage.id).toEqual(
        ACCESSORIES.filter(({ slot }) => slot !== "neck")
          .map(({ id }) => id)
          .sort(),
      );
    }
  });

  it("never sleeps as an egg", () => {
    const egg = asleep("egg");
    expect(hasPart(egg, "asleep")).toBe(false);
    expect(hasPart(egg, "zzz")).toBe(false);
    expect(egg).not.toContain("dort");
  });
});
