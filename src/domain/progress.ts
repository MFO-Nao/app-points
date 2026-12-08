/**
 * Growth rules: total points, current stage and progress towards the next one.
 * Pure functions: the stages come in as a parameter (from src/config/game.ts in the app).
 */

/** Anything that records points given to a child. */
export type PointsEntry = { readonly points: number };

/** A stage reached once the total of points is at least its threshold. */
export type StageThreshold = { readonly threshold: number };

export type Progress<S extends StageThreshold> = {
  /** Stage reached with this total. */
  stage: S;
  /** Next stage, or null once the final stage is reached. */
  next: S | null;
  /** Points still needed to reach the next stage (0 at the final stage). */
  pointsToNext: number;
  /** How full the gauge towards the next stage is, from 0 to 1 (1 at the final stage). */
  ratio: number;
};

function assertWholePoints(value: number, what: string) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${what} must be a whole number of points, 0 or more: ${value}`);
  }
}

/** Sum of the points of every entry. Points only ever add up. */
export function totalPoints(entries: readonly PointsEntry[]): number {
  return entries.reduce((total, entry) => {
    assertWholePoints(entry.points, "Entry points");
    return total + entry.points;
  }, 0);
}

/** Index of the stage reached with this total. Stages must be sorted by increasing threshold. */
function stageIndexFor(total: number, stages: readonly StageThreshold[]): number {
  assertWholePoints(total, "Total");
  let reached = -1;
  stages.forEach((stage, index) => {
    if (total >= stage.threshold) reached = index;
  });
  if (reached === -1) throw new RangeError(`No stage is reached with ${total} points`);
  return reached;
}

/** Stage reached with this total. */
export function stageFor<S extends StageThreshold>(total: number, stages: readonly S[]): S {
  return stages[stageIndexFor(total, stages)];
}

/** Stage reached with this total and progress towards the next one. */
export function progressFor<S extends StageThreshold>(
  total: number,
  stages: readonly S[],
): Progress<S> {
  const index = stageIndexFor(total, stages);
  const stage = stages[index];
  const next = stages[index + 1] ?? null;
  if (next === null) return { stage, next, pointsToNext: 0, ratio: 1 };
  return {
    stage,
    next,
    pointsToNext: next.threshold - total,
    ratio: (total - stage.threshold) / (next.threshold - stage.threshold),
  };
}

/**
 * Stage newly reached when the total goes from `before` to `after`, or null if no threshold was
 * crossed. When several thresholds are crossed at once, returns the highest stage reached.
 */
export function stageCrossed<S extends StageThreshold>(
  before: number,
  after: number,
  stages: readonly S[],
): S | null {
  const from = stageIndexFor(before, stages);
  const to = stageIndexFor(after, stages);
  return to > from ? stages[to] : null;
}
