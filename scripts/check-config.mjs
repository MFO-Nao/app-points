// Proves that the game can be tuned from src/config/game.ts alone (US-17, US-34): gives every
// threshold, the most and the first points of a gift and the egg crack ratio other values, computed
// from those of the file (scripts/retune.mjs), then runs the type check, the unit tests, a
// production build and the end-to-end tests against them. game.ts is then put back as it was, and
// the build made again with the real values.
//
//   npm run check:config

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { RetuneError, retune, TEST_VALUES_MARK } from "./retune.mjs";

const FILE = "src/config/game.ts";
// The real file while the check runs: if the check is killed outright, the next one puts it back.
const BACKUP = `${FILE}.check-config-backup`;

function run(command) {
  console.log(`\n> ${command}`);
  return spawnSync(command, { stdio: "inherit", shell: true }).status === 0;
}

function restore() {
  if (existsSync(BACKUP)) renameSync(BACKUP, FILE);
}

// A check killed before it could put the file back.
if (existsSync(BACKUP)) {
  console.log(`${FILE} put back from a check that did not finish.`);
  restore();
}
const original = readFileSync(FILE, "utf8");
if (original.startsWith(TEST_VALUES_MARK)) {
  console.error(`FAILED: ${FILE} holds test values and no backup was found. Restore it with git.`);
  process.exit(1);
}

let retuned;
try {
  retuned = retune(original, FILE);
} catch (error) {
  if (!(error instanceof RetuneError)) throw error;
  console.error(`FAILED before any test: ${error.message}. Update scripts/retune.mjs.`);
  process.exit(1);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    restore();
    process.exit(1);
  });
}

let ok = false;
writeFileSync(BACKUP, original);
try {
  writeFileSync(FILE, retuned.source);
  console.log(`${FILE} retuned for the check:`, JSON.stringify(retuned.changes));
  // Playwright serves the production build: build it with the other values first.
  ok = ["npm run typecheck", "npx vitest run", "npm run build", "npx playwright test"].every(run);
} finally {
  restore();
}

// The build left behind must be the real game: build it again, or remove it if that fails.
if (!run("npm run build")) {
  rmSync(".next", { recursive: true, force: true });
  console.error("The build with the real values failed: .next is removed.");
  ok = false;
}

console.log(
  ok
    ? `\nOK: the game works with other values, changed in ${FILE} only.`
    : `\nFAILED: some code or test does not follow ${FILE}. ${FILE} is restored.`,
);
process.exit(ok ? 0 : 1);
