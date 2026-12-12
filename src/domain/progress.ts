/**
 * Growth rules: current stage and progress towards the next one, from a total of points
 * (summed by the database). Pure functions: the stages come in as a parameter
 * (from src/config/game.ts in the app).
 */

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
 * Stages to celebrate, in order, when the total goes from `before` to `after`: the highest one
 * reached, after the hatching when the creature was still an egg, as this is where its species is
 * announced. Empty if no threshold was crossed.
 */
export function stagesToCelebrate<S extends StageThreshold>(
  before: number,
  after: number,
  stages: readonly S[],
): S[] {
  const from = stageIndexFor(before, stages);
  const to = stageIndexFor(after, stages);
  if (to <= from) return [];
  return from === 0 && to > 1 ? [stages[1], stages[to]] : [stages[to]];
}

/**
 * Whether the egg shows a crack: the creature is still at its first stage (the egg) and at least
 * `crackRatio` of the way to hatching. Derived from the total, like the stage: never stored.
 */
export function isAboutToHatch(
  total: number,
  stages: readonly StageThreshold[],
  crackRatio: number,
): boolean {
  if (!(crackRatio > 0 && crackRatio < 1)) {
    throw new RangeError(`The crack ratio must be between 0 and 1: ${crackRatio}`);
  }
  const { stage, next, ratio } = progressFor(total, stages);
  return stage === stages[0] && next !== null && ratio >= crackRatio;
}
