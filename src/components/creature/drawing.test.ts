import { describe, expect, it } from "vitest";
import { ellipsePath, facePath, spikesPath } from "./drawing";

const MANE = { cx: 0, cy: -100, rx: 50, ry: 50, inner: 1, outer: 1.4, from: 180, to: 360 };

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

describe("spikesPath", () => {
  it("draws one tip per spike, closed through the center", () => {
    const path = spikesPath({ ...MANE, count: 4 });
    expect(path.startsWith("M0,-100 L-50,-100")).toBe(true);
    expect(path.match(/Q/g)).toHaveLength(8);
    expect(path.endsWith("50,-100Z")).toBe(true);
  });

  it("puts the tips on the outer ellipse", () => {
    // A single spike over the top: its tip is three quarters of the way, at 315 degrees.
    const tip = spikesPath({ ...MANE, count: 1 }).split(" ")[3];
    const [x, y] = tip.split(",").map(Number);
    expect(Math.hypot(x, y + 100)).toBeCloseTo(70, 0);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeLessThan(-100);
  });

  it("refuses a mane without spikes or with spikes pointing inwards", () => {
    expect(() => spikesPath({ ...MANE, count: 0 })).toThrow(RangeError);
    expect(() => spikesPath({ ...MANE, count: 2.5 })).toThrow(RangeError);
    expect(() => spikesPath({ ...MANE, inner: 1.4, outer: 1, count: 3 })).toThrow(RangeError);
  });
});
