// Pre-commit guard (US-34): refuses to commit src/config/game.ts with the test values of
// check:config, left behind by a check that was killed.

import { execFileSync } from "node:child_process";
import { TEST_VALUES_MARK } from "./retune.mjs";

const FILE = "src/config/game.ts";
let staged = "";
try {
  // The file as it will be committed.
  staged = execFileSync("git", ["show", `:${FILE}`], { encoding: "utf8" });
} catch {
  process.exit(0); // Not in the index (deleted or renamed): nothing to check.
}
if (staged.startsWith(TEST_VALUES_MARK)) {
  console.error(
    `${FILE} holds the test values of check:config. Run npm run check:config again, or restore the file with git.`,
  );
  process.exit(1);
}
