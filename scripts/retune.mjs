// Computes other game values from src/config/game.ts, for check:config (US-34). Reads the file with
// the TypeScript parser and rewrites only the numbers, so that any change in the shape of the file
// fails here, clearly, before any test runs.

import ts from "typescript";

/** First line of a retuned game.ts: the pre-commit hook refuses a file that starts with it. */
export const TEST_VALUES_MARK =
  "// CHECK-CONFIG TEST VALUES: never commit this file (npm run check:config puts it back).";

/** Lists whose `threshold` of each entry is replaced. */
const THRESHOLD_LISTS = ["STAGES", "ACCESSORIES"];

/**
 * Another rhythm for every threshold: strictly increasing, so the order between stages and
 * accessories (and every rule of game.test.ts) holds, and different from each positive threshold.
 * 0, where the game starts, stays 0.
 */
export const otherThreshold = (value) => (value === 0 ? 0 : Math.floor((value * 3) / 4) + 1);

class RetuneError extends Error {}

/** The array or number behind `as const`, `satisfies …` or parentheses. */
function unwrap(node) {
  while (
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isParenthesizedExpression(node)
  ) {
    node = node.expression;
  }
  return node;
}

/** The value of a plain number, or of a fraction of two plain numbers (2 / 3). */
function numberOf(node, name) {
  node = unwrap(node);
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.SlashToken &&
    ts.isNumericLiteral(unwrap(node.left)) &&
    ts.isNumericLiteral(unwrap(node.right))
  ) {
    return Number(unwrap(node.left).text) / Number(unwrap(node.right).text);
  }
  throw new RetuneError(`${name} must be a plain number or a fraction like 2 / 3`);
}

/**
 * game.ts with other values: every threshold of STAGES and ACCESSORIES, the most and the first
 * points of a gift, the egg crack ratio, the mission durations, the most missions running, how long a creature stays full, when a poop
 * appears and the most poops shown. Throws a clear error when the file has another shape.
 */
export function retune(source, fileName = "game.ts") {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const constants = new Map();
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) {
        constants.set(declaration.name.text, declaration.initializer);
      }
    }
  }
  const find = (name) => {
    const node = constants.get(name);
    if (!node) throw new RetuneError(`${name} not found in ${fileName}`);
    return node;
  };

  /** Replacements: [start, end, text], applied from the end. */
  const edits = [];
  const replace = (node, text) => edits.push([node.getStart(file), node.getEnd(), text]);
  const changes = {};

  const thresholds = [];
  for (const name of THRESHOLD_LISTS) {
    const list = unwrap(find(name));
    if (!ts.isArrayLiteralExpression(list)) throw new RetuneError(`${name} must be an array`);
    if (list.elements.length === 0) throw new RetuneError(`${name} is empty`);
    changes[name] = list.elements.map((element, index) => {
      const entry = unwrap(element);
      const property =
        ts.isObjectLiteralExpression(entry) &&
        entry.properties.find(
          (p) =>
            ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === "threshold",
        );
      if (!property) throw new RetuneError(`${name}[${index}] has no threshold`);
      const value = numberOf(property.initializer, `${name}[${index}].threshold`);
      if (!Number.isInteger(value) || value < 0) {
        throw new RetuneError(`${name}[${index}].threshold must be a whole number, 0 or more`);
      }
      const other = otherThreshold(value);
      replace(property.initializer, String(other));
      thresholds.push(value);
      return other;
    });
  }
  // Every positive threshold changes, and the order between all of them is kept.
  const distinct = [...new Set(thresholds)].sort((a, b) => a - b);
  for (const [index, value] of distinct.entries()) {
    if (value > 0 && otherThreshold(value) === value) {
      throw new RetuneError(`threshold ${value} would stay the same: change otherThreshold`);
    }
    if (index > 0 && otherThreshold(value) <= otherThreshold(distinct[index - 1])) {
      throw new RetuneError(
        `thresholds ${distinct[index - 1]} and ${value} would merge: change otherThreshold`,
      );
    }
  }

  const max = numberOf(find("MAX_POINTS_PER_GIFT"), "MAX_POINTS_PER_GIFT");
  let otherMax = Math.max(1, Math.floor(max * 0.7));
  if (otherMax === max) otherMax = max + 1;
  replace(unwrap(find("MAX_POINTS_PER_GIFT")), String(otherMax));

  const first = numberOf(find("DEFAULT_POINTS_PER_GIFT"), "DEFAULT_POINTS_PER_GIFT");
  let otherFirst = Math.min(otherMax, Math.max(1, Math.ceil(first / 2)));
  if (otherFirst === first) otherFirst = otherFirst < otherMax ? otherFirst + 1 : otherFirst - 1;
  if (otherFirst < 1 || otherFirst === first) {
    throw new RetuneError("DEFAULT_POINTS_PER_GIFT: no other value fits under the most points");
  }
  replace(unwrap(find("DEFAULT_POINTS_PER_GIFT")), String(otherFirst));

  const ratio = numberOf(find("EGG_CRACK_RATIO"), "EGG_CRACK_RATIO");
  const otherRatio = ratio === 1 / 2 ? "1 / 3" : "1 / 2";
  replace(unwrap(find("EGG_CRACK_RATIO")), otherRatio);

  const durations = unwrap(find("MISSION_DURATIONS_MINUTES"));
  if (!ts.isArrayLiteralExpression(durations) || durations.elements.length === 0) {
    throw new RetuneError("MISSION_DURATIONS_MINUTES must be a list of numbers");
  }
  // Same rhythm as the thresholds: other minutes, in the same order.
  changes.MISSION_DURATIONS_MINUTES = durations.elements.map((element, index) => {
    const value = numberOf(element, `MISSION_DURATIONS_MINUTES[${index}]`);
    if (!Number.isInteger(value) || value < 5) {
      throw new RetuneError(
        `MISSION_DURATIONS_MINUTES[${index}] must be a whole number, 5 or more`,
      );
    }
    const other = otherThreshold(value);
    replace(unwrap(element), String(other));
    return other;
  });

  const running = numberOf(find("MAX_RUNNING_MISSIONS"), "MAX_RUNNING_MISSIONS");
  const otherRunning = running > 1 ? running - 1 : running + 1;
  replace(unwrap(find("MAX_RUNNING_MISSIONS")), String(otherRunning));

  // How long a creature stays full: another number of minutes, at least 5 like the durations.
  const full = numberOf(find("MEAL_FULL_MINUTES"), "MEAL_FULL_MINUTES");
  if (!Number.isInteger(full) || full < 5) {
    throw new RetuneError("MEAL_FULL_MINUTES must be a whole number, 5 or more");
  }
  const otherFull = otherThreshold(full);
  replace(unwrap(find("MEAL_FULL_MINUTES")), String(otherFull));

  // When a poop appears: another number of minutes, at least 5 like the durations.
  const poop = numberOf(find("POOP_DELAY_MINUTES"), "POOP_DELAY_MINUTES");
  if (!Number.isInteger(poop) || poop < 5) {
    throw new RetuneError("POOP_DELAY_MINUTES must be a whole number, 5 or more");
  }
  const otherPoop = otherThreshold(poop);
  replace(unwrap(find("POOP_DELAY_MINUTES")), String(otherPoop));

  // The most poops shown: one less, or one more when there is only one.
  const poops = numberOf(find("MAX_VISIBLE_POOPS"), "MAX_VISIBLE_POOPS");
  const otherPoops = poops > 1 ? poops - 1 : poops + 1;
  replace(unwrap(find("MAX_VISIBLE_POOPS")), String(otherPoops));

  // Points for a care: one more, within what the database gives (10 at most).
  const care = numberOf(find("CARE_POINTS"), "CARE_POINTS");
  if (!Number.isInteger(care) || care < 1 || care > 10) {
    throw new RetuneError("CARE_POINTS must be a whole number from 1 to 10");
  }
  const otherCare = care < 10 ? care + 1 : care - 1;
  replace(unwrap(find("CARE_POINTS")), String(otherCare));

  // The most routines and tasks: one less, or one more when there is only one. The database
  // accepts up to 20 of each.
  const routines = numberOf(find("MAX_ROUTINES"), "MAX_ROUTINES");
  const otherRoutines = routines > 1 ? routines - 1 : routines + 1;
  replace(unwrap(find("MAX_ROUTINES")), String(otherRoutines));
  const tasks = numberOf(find("MAX_ROUTINE_TASKS"), "MAX_ROUTINE_TASKS");
  const otherTasks = tasks > 1 ? tasks - 1 : tasks + 1;
  replace(unwrap(find("MAX_ROUTINE_TASKS")), String(otherTasks));

  // When a new routine shows and goes: other quarter hours of the same day, the end after the start.
  const starts = numberOf(find("DEFAULT_ROUTINE_START_MINUTES"), "DEFAULT_ROUTINE_START_MINUTES");
  const ends = numberOf(find("DEFAULT_ROUTINE_END_MINUTES"), "DEFAULT_ROUTINE_END_MINUTES");
  const onQuarter = (minutes) => Number.isInteger(minutes) && minutes % 15 === 0;
  if (!onQuarter(starts) || !onQuarter(ends) || starts < 0 || ends >= 1440 || ends <= starts) {
    throw new RetuneError(
      "DEFAULT_ROUTINE_START_MINUTES and DEFAULT_ROUTINE_END_MINUTES must be quarter hours of a day, the end after the start",
    );
  }
  const otherStarts = starts >= 60 ? starts - 60 : starts + 15;
  const otherEnds = ends - 15 > otherStarts ? ends - 15 : ends + 15;
  replace(unwrap(find("DEFAULT_ROUTINE_START_MINUTES")), String(otherStarts));
  replace(unwrap(find("DEFAULT_ROUTINE_END_MINUTES")), String(otherEnds));

  Object.assign(changes, {
    MAX_ROUTINES: otherRoutines,
    MAX_ROUTINE_TASKS: otherTasks,
    DEFAULT_ROUTINE_START_MINUTES: otherStarts,
    DEFAULT_ROUTINE_END_MINUTES: otherEnds,
    CARE_POINTS: otherCare,
    POOP_DELAY_MINUTES: otherPoop,
    MAX_VISIBLE_POOPS: otherPoops,
    MEAL_FULL_MINUTES: otherFull,
    MAX_RUNNING_MISSIONS: otherRunning,
    MAX_POINTS_PER_GIFT: otherMax,
    DEFAULT_POINTS_PER_GIFT: otherFirst,
    EGG_CRACK_RATIO: otherRatio,
  });

  let result = source;
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) {
    result = result.slice(0, start) + text + result.slice(end);
  }
  return { source: `${TEST_VALUES_MARK}\n${result}`, changes };
}

export { RetuneError };

/**
 * What to do, before a check, with a backup left by a check that was killed:
 * - "restore": game.ts still holds the test values, the backup is the real file;
 * - "drop-backup": game.ts was put back or changed since: it is kept, the old backup is removed;
 * - "stuck": game.ts holds test values and there is no backup to put back;
 * - "none": nothing was left behind.
 */
export function recovery(current, hasBackup) {
  const retuned = current.startsWith(TEST_VALUES_MARK);
  if (hasBackup) return retuned ? "restore" : "drop-backup";
  return retuned ? "stuck" : "none";
}
