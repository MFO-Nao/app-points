// Proves that the game can be tuned from src/config/game.ts alone (US-17): replaces every stage
// threshold, accessory threshold, the most and the first points of a gift and the egg crack ratio with a different
// set, runs the type check, the unit tests and the end-to-end tests against it, then puts the file back as it was.
//
//   npm run check:config   type check + unit tests + build + e2e on the production build
//
// The build left in .next is the one with the other values: build again before other e2e runs.

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const FILE = "src/config/game.ts";

// Another rhythm: faster hatching, accessories elsewhere. Each list is applied
// by position; it must have as many values as the file has entries.
const OTHER_VALUES = {
  STAGES: { key: "threshold", values: [0, 20, 120, 300, 600] },
  ACCESSORIES: {
    key: "threshold",
    values: [40, 55, 90, 110, 160, 190, 250, 280, 330, 380, 430, 520, 560, 700, 800, 950],
  },
};

// Single values, replaced as written in the file.
const OTHER_SINGLE_VALUES = {
  EGG_CRACK_RATIO: "1 / 2",
  MAX_POINTS_PER_GIFT: "35",
  DEFAULT_POINTS_PER_GIFT: "5",
};

const original = readFileSync(FILE, "utf8");

function retune(source) {
  let result = source;
  for (const [name, { key, values }] of Object.entries(OTHER_VALUES)) {
    const block = new RegExp(`export const ${name} = \\[[\\s\\S]*?\\] as const;`);
    const match = result.match(block);
    if (!match) throw new Error(`${name} not found in ${FILE}`);
    let index = 0;
    const replaced = match[0].replace(new RegExp(`\\b${key}: \\d+`, "g"), () => {
      if (index >= values.length) throw new Error(`${name}: more entries than values to try`);
      return `${key}: ${values[index++]}`;
    });
    if (index !== values.length) {
      throw new Error(`${name}: ${index} entries in ${FILE}, ${values.length} values to try`);
    }
    if (replaced === match[0]) throw new Error(`${name}: nothing changed`);
    result = result.replace(match[0], () => replaced);
  }
  for (const [name, value] of Object.entries(OTHER_SINGLE_VALUES)) {
    const line = new RegExp(`export const ${name} = [^;]+;`);
    if (!line.test(result)) throw new Error(`${name} not found in ${FILE}`);
    const replaced = result.replace(line, () => `export const ${name} = ${value};`);
    if (replaced === result) throw new Error(`${name}: nothing changed`);
    result = replaced;
  }
  return result;
}

function run(command) {
  console.log(`\n> ${command}`);
  // E2E_BUILD: Playwright serves the production build, never the development server.
  const env = { ...process.env, E2E_BUILD: "1" };
  const { status } = spawnSync(command, { stdio: "inherit", shell: true, env });
  return status === 0;
}

let restored = false;
function restore() {
  if (restored) return;
  writeFileSync(FILE, original);
  restored = true;
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    restore();
    process.exit(1);
  });
}

let ok = false;
try {
  writeFileSync(FILE, retune(original));
  console.log(
    `${FILE} retuned for the check:`,
    JSON.stringify({ ...OTHER_VALUES, ...OTHER_SINGLE_VALUES }),
  );
  // The development server is too slow for the whole suite on every worker: test the build.
  const steps = ["npm run typecheck", "npx vitest run", "npm run build", "npx playwright test"];
  ok = steps.every(run);
} finally {
  restore();
}

console.log(
  ok
    ? `\nOK: the game works with other values, changed in ${FILE} only.`
    : `\nFAILED: some code or test does not follow ${FILE}. ${FILE} is restored.`,
);
process.exit(ok ? 0 : 1);
