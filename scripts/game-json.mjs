// Writes every game value of src/config/game.ts as JSON, for the Flutter app (ADR 0034):
// mobile/test/config/game.json is checked against mobile/lib/config/game.dart by a Dart test.
//
//   node scripts/game-json.mjs           writes the file
//   node scripts/game-json.mjs --check   fails if the file no longer matches game.ts
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const target = fileURLToPath(new URL("../mobile/test/config/game.json", import.meta.url));
const game = await import(new URL("../src/config/game.ts", import.meta.url).href);
const json = `${JSON.stringify(game, null, 2)}\n`;

if (process.argv.includes("--check")) {
  const current = readFileSync(target, "utf8");
  if (current !== json) {
    console.error("mobile/test/config/game.json is out of date: run node scripts/game-json.mjs");
    process.exit(1);
  }
  console.log("game.json matches game.ts");
} else {
  writeFileSync(target, json);
  console.log(`Wrote ${target}`);
}
