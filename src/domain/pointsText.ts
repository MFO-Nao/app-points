/** A number of points in French, where the plural starts at 2: « 1 point », « 12 points ». */
export function pointsText(points: number): string {
  return `${points} ${points < 2 ? "point" : "points"}`;
}

/** The same, shortened: « 1 pt », « 12 pts ». */
export function shortPointsText(points: number): string {
  return `${points} ${points < 2 ? "pt" : "pts"}`;
}
