// Proves that the game can be tuned from src/config/game.ts alone (US-17, US-34): gives every
// threshold, the most and the first points of a gift and the egg crack ratio other values, computed
// from those of the file (scripts/retune.mjs), then runs the type check, the unit tests, a
// production build and the end-to-end tests against them. game.ts is then put back as it was, and
// the build made again with the real values.
//
//   npm run check:config

import { spawn } from "node:child_process";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { recovery, RetuneError, retune } from "./retune.mjs";

const FILE = "src/config/game.ts";
// The real file while the check runs: if the check is killed outright, the next one puts it back.
const BACKUP = `${FILE}.check-config-backup`;

/** The command running, and whether Ctrl+C was pressed. */
let current = null;
let stopping = false;

/**
 * Runs a command; true when it passed. Asynchronous, so that Ctrl+C is handled at once: a blocking
 * run would only see it once every step is over.
 */
function run(command) {
  if (stopping) return Promise.resolve(false);
  console.log(`\n> ${command}`);
  return new Promise((resolve) => {
    // No input: on Windows, Ctrl+C would leave cmd.exe waiting for "Terminate batch job (Y/N)?".
    current = spawn(command, { stdio: ["ignore", "inherit", "inherit"], shell: true });
    current.on("close", (status) => {
      current = null;
      resolve(status === 0);
    });
  });
}

/**
 * Ctrl+C: puts game.ts back at once, then, once the command it also stopped has ended, removes a
 * build that may hold test values, and stops.
 */
function interrupted() {
  if (stopping) return;
  stopping = true;
  restore();
  const end = () => {
    rmSync(".next", { recursive: true, force: true });
    console.error(`\nInterrupted: ${FILE} is put back and .next removed.`);
    process.exit(130);
  };
  if (current) current.on("close", end);
  else end();
}

function restore() {
  if (existsSync(BACKUP)) renameSync(BACKUP, FILE);
}

// What a check killed outright may have left behind.
switch (recovery(readFileSync(FILE, "utf8"), existsSync(BACKUP))) {
  case "restore":
    console.log(`${FILE} put back from a check that did not finish.`);
    restore();
    break;
  case "drop-backup":
    // game.ts was put back or changed since: never overwrite it with an old copy.
    console.log(`${FILE} kept as it is; the backup of a check that did not finish is removed.`);
    rmSync(BACKUP);
    break;
  case "stuck":
    console.error(
      `FAILED: ${FILE} holds test values and no backup was found. Restore it with git.`,
    );
    process.exit(1);
}
const original = readFileSync(FILE, "utf8");

let retuned;
try {
  retuned = retune(original, FILE);
} catch (error) {
  if (!(error instanceof RetuneError)) throw error;
  console.error(`FAILED before any test: ${error.message}. Update scripts/retune.mjs.`);
  process.exit(1);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, interrupted);

let ok = false;
writeFileSync(BACKUP, original);
try {
  writeFileSync(FILE, retuned.source);
  console.log(`${FILE} retuned for the check:`, JSON.stringify(retuned.changes));
  // Playwright serves the production build: build it with the other values first.
  for (const command of [
    "npm run typecheck",
    "npx vitest run",
    "npm run build",
    "npx playwright test",
  ]) {
    ok = await run(command);
    if (!ok) break;
  }
} finally {
  restore();
}

// The build left behind must be the real game: build it again, or remove it if that fails.
if (!(await run("npm run build"))) {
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
