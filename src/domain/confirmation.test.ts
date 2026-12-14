import { expect, it } from "vitest";
import { isConfirmedBy } from "./confirmation";

it("takes the word in any case, with spaces around, and nothing else", () => {
  for (const input of ["EFFACER", "effacer", " Effacer "]) {
    expect(isConfirmedBy("EFFACER", input), input).toBe(true);
  }
  for (const input of ["", " ", "EFFACE", "EFFACER TOUT", "SUPPRIMER"]) {
    expect(isConfirmedBy("EFFACER", input), input).toBe(false);
  }
});
