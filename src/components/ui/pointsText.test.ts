import { expect, it } from "vitest";
import { pointsText, shortPointsText } from "./pointsText";

it("writes points in the singular up to 1, in the plural from 2", () => {
  expect([0, 1, 2, 30].map(pointsText)).toEqual(["0 point", "1 point", "2 points", "30 points"]);
  expect([0, 1, 2, 30].map(shortPointsText)).toEqual(["0 pt", "1 pt", "2 pts", "30 pts"]);
});
