import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PALETTES, STAGES, type PaletteId, type StageId } from "@/config/game";
import Creature from "./Creature";

/** Body parts that must appear at each stage, and only there: the creature matures as it grows. */
const PARTS_BY_STAGE: Record<StageId, string[]> = {
  egg: ["egg"],
  baby: ["body", "feet", "eyes", "tuft"],
  small: ["body", "feet", "eyes", "tuft", "ears", "arms"],
  big: ["body", "feet", "eyes", "eyelids", "ears", "arms", "tail", "mane", "stripes"],
  adult: [
    "body",
    "head",
    "feet",
    "eyes",
    "brows",
    "ears",
    "arms",
    "tail",
    "mane",
    "back-mane",
    "stripes",
  ],
};
const ALL_PARTS = [...new Set([...Object.values(PARTS_BY_STAGE).flat(), "wings", "egg-crack"])];

function render(stage: StageId, color: PaletteId, cracked?: boolean) {
  return renderToStaticMarkup(<Creature stage={stage} color={color} cracked={cracked} />);
}

describe("Creature", () => {
  for (const stage of STAGES) {
    for (const palette of PALETTES) {
      it(`draws the ${stage.id} stage in ${palette.id}`, () => {
        const svg = render(stage.id, palette.id);

        expect(svg).toContain(
          `aria-label="Créature ${palette.label.toLowerCase()}, stade ${stage.label.toLowerCase()}"`,
        );
        expect(svg).toContain(palette.body);
        expect(svg).toContain(palette.light);
        expect(svg).toContain(palette.dark);

        for (const part of ALL_PARTS) {
          const expected = PARTS_BY_STAGE[stage.id].includes(part);
          expect(svg.includes(`data-part="${part}"`), `${part} at ${stage.id}`).toBe(expected);
        }
      });
    }
  }

  it("grows from baby to adult", () => {
    const scaleOf = (stage: StageId) =>
      Number(/scale\(([\d.]+)\)/.exec(render(stage, "mint"))?.[1]);
    expect(scaleOf("baby")).toBeLessThan(scaleOf("small"));
    expect(scaleOf("small")).toBeLessThan(scaleOf("big"));
    expect(scaleOf("big")).toBeLessThan(scaleOf("adult"));
  });

  it("is a plain image by default and a button when interactive", () => {
    expect(render("baby", "mint")).not.toContain("<button");
    const markup = renderToStaticMarkup(<Creature stage="baby" color="mint" interactive />);
    expect(markup).toMatch(/^<button type="button"[^>]*><svg[^>]*role="img"/);
  });

  it("blinks at every stage after the egg", () => {
    for (const stage of STAGES.slice(1)) {
      expect(render(stage.id, "mint"), stage.id).toMatch(
        /<g data-part="pupils" class="[^"]*pupils/,
      );
    }
  });

  it("blinks the pupils only, not the eye shines", () => {
    const svg = render("baby", "mint");
    const pupils = /<g data-part="pupils"[^>]*>(.*?)<\/g>/.exec(svg)?.[1] ?? "";
    expect(pupils.match(/<ellipse/g)).toHaveLength(2);
    expect(pupils).not.toContain("#ffffff");
    expect(svg).toMatch(/<g data-part="eye-shine" fill="#ffffff">/);
  });

  it("keeps the mane behind the body", () => {
    for (const stage of ["big", "adult"] as const) {
      const svg = render(stage, "mint");
      expect(svg.indexOf('data-part="mane"'), stage).toBeLessThan(svg.indexOf('data-part="body"'));
    }
  });

  it("cracks the egg when asked, and says so", () => {
    const svg = render("egg", "mint", true);
    expect(svg).toContain('data-part="egg-crack"');
    expect(svg).toContain('aria-label="Créature menthe, stade œuf, œuf qui va bientôt éclore"');
  });

  it("draws no crack once hatched", () => {
    const svg = render("baby", "mint", true);
    expect(svg).not.toContain('data-part="egg-crack"');
    expect(svg).not.toContain("éclore");
  });

  it("gives each shaded shape its own clip, so creatures can share a screen", () => {
    const ids = [...render("adult", "mint").matchAll(/<clipPath id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(10);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("rejects an unknown color or stage", () => {
    expect(() => render("baby", "plaid" as PaletteId)).toThrow("Unknown creature color");
    expect(() => render("giant" as StageId, "mint")).toThrow("Unknown creature stage");
  });
});
