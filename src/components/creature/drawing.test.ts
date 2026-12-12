import { describe, expect, it } from "vitest";
import { ellipsePath, facePath } from "./drawing";

describe("ellipsePath", () => {
  it("draws a closed ellipse as two arcs", () => {
    expect(ellipsePath(0, -60, 50, 40)).toBe("M-50,-60 a50,40 0 1,0 100,0 a50,40 0 1,0 -100,0Z");
  });
});

describe("facePath", () => {
  it("draws a closed, symmetrical face around its center", () => {
    const path = facePath(0, -100, 40, 30);
    expect(path.startsWith("M0,-130 ")).toBe(true);
    expect(path.endsWith(" 0,-130Z")).toBe(true);
    expect(path).toContain(" 0,-70 ");
    expect(path).toContain(" 40,-96.4 ");
    expect(path).toContain(" -40,-96.4 ");
  });
});
