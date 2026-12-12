import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SPECIES, type PaletteId, type StageId } from "@/config/game";
import Creature from "./Creature";

/** What every species shares; the drawings of each one are tested in species/species.test.tsx. */
const [{ id: species }] = SPECIES;

function render(stage: StageId, color: PaletteId = "mint") {
  return renderToStaticMarkup(<Creature species={species} stage={stage} color={color} />);
}

describe("Creature", () => {
  it("is a plain image by default and a button when interactive", () => {
    expect(render("baby")).not.toContain("<button");
    const markup = renderToStaticMarkup(
      <Creature species={species} stage="baby" color="mint" interactive />,
    );
    expect(markup).toMatch(/^<button type="button"[^>]*><svg[^>]*role="img"/);
  });

  it("rejects an unknown color or stage", () => {
    expect(() => render("baby", "plaid" as PaletteId)).toThrow("Unknown creature color");
    expect(() => render("giant" as StageId)).toThrow("Unknown creature stage");
  });
});
