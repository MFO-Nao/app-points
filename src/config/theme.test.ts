import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { theme } from "./theme";

const css = readFileSync("src/app/globals.css", "utf8");

/** The value of a CSS variable inside the first block that starts with `selector`. */
function variable(selector: string, name: string) {
  const block = css.slice(css.indexOf(`${selector} {`));
  return block.slice(0, block.indexOf("}")).match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1];
}

/** WCAG relative luminance, then the contrast ratio of two colours. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("theme", () => {
  it("is mirrored in globals.css, by day and by night", () => {
    for (const name of ["background", "foreground", "danger", "surface"] as const) {
      expect(variable(":root", name)).toBe(theme[name]);
      expect(variable(":root[data-night]", name)).toBe(theme.night[name]);
    }
  });

  it("keeps the night's text readable on its background and its cards (AA)", () => {
    for (const ground of [theme.night.background, theme.night.surface]) {
      expect(contrast(theme.night.foreground, ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.night.danger, ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
