import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PALETTES, STAGES, type PaletteId, type StageId } from "@/config/game";
import Creature from "./Creature";

/** Body parts that must appear at each stage, and only there. */
const PARTS_BY_STAGE: Record<StageId, string[]> = {
  egg: ["egg"],
  baby: ["body", "eyes", "tuft"],
  small: ["body", "eyes", "tuft", "ears", "arms"],
  big: ["body", "eyes", "tuft", "ears", "arms", "tail", "spots"],
  adult: ["body", "eyes", "tuft", "ears", "arms", "tail", "spots", "wings"],
};
const ALL_PARTS = ["egg", "body", "eyes", "tuft", "ears", "arms", "tail", "spots", "wings"];

function render(stage: StageId, color: PaletteId) {
  return renderToStaticMarkup(<Creature stage={stage} color={color} />);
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
        if (stage.id !== "egg") expect(svg).toContain(palette.dark);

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

  it("blinks the pupils only, not the eye shines", () => {
    const svg = render("baby", "mint");
    const pupils = /<g data-part="pupils"[^>]*>(.*?)<\/g>/.exec(svg)?.[1] ?? "";
    expect(pupils.match(/<circle/g)).toHaveLength(2);
    expect(pupils).not.toContain("#ffffff");
    expect(svg).toMatch(/<g data-part="eye-shine" fill="#ffffff">/);
  });

  it("rejects an unknown color or stage", () => {
    expect(() => render("baby", "plaid" as PaletteId)).toThrow("Unknown creature color");
    expect(() => render("giant" as StageId, "mint")).toThrow("Unknown creature stage");
  });
});
