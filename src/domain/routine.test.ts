import { describe, expect, it } from "vitest";
import {
  areRoutineTasks,
  gesturesText,
  routineSummary,
  daysLabel,
  EVERY_DAY,
  hasDay,
  isDays,
  isRoutineName,
  isRoutineTask,
  isWindow,
  timeChoices,
  timeLabel,
  timeValue,
  toggleDay,
  weekDayOf,
} from "./routine";

const days = (...indexes: number[]) => indexes.reduce((all, i) => all | (1 << i), 0);

describe("routine texts", () => {
  it("accepts a name of 1 to 30 characters and a task of 1 to 40, once trimmed", () => {
    expect(isRoutineName("  Routine du soir ")).toBe(true);
    expect(isRoutineName("   ")).toBe(false);
    expect(isRoutineName("a".repeat(30))).toBe(true);
    expect(isRoutineName("a".repeat(31))).toBe(false);
    expect(isRoutineTask("é".repeat(40))).toBe(true);
    expect(isRoutineTask("a".repeat(41))).toBe(false);
  });

  it("accepts 1 to the most tasks, each valid", () => {
    expect(areRoutineTasks(["Dents"], 2)).toBe(true);
    expect(areRoutineTasks([], 2)).toBe(false);
    expect(areRoutineTasks(["a", "b", "c"], 2)).toBe(false);
    expect(areRoutineTasks(["a", " "], 2)).toBe(false);
  });
});

describe("routine days", () => {
  it("needs at least one day of the week", () => {
    expect(isDays(EVERY_DAY)).toBe(true);
    expect(isDays(1)).toBe(true);
    expect(isDays(0)).toBe(false);
    expect(isDays(128)).toBe(false);
    expect(isDays(1.5)).toBe(false);
  });

  it("adds and removes a day", () => {
    expect(toggleDay(EVERY_DAY, 6)).toBe(days(0, 1, 2, 3, 4, 5));
    expect(toggleDay(0, 2)).toBe(days(2));
    expect(hasDay(days(2), 2)).toBe(true);
    expect(hasDay(days(2), 3)).toBe(false);
  });

  it("reads the day of a date Monday first", () => {
    expect(weekDayOf(new Date(2026, 11, 14))).toBe(0); // a Monday
    expect(weekDayOf(new Date(2026, 11, 20))).toBe(6); // a Sunday
  });

  it("says the days simply", () => {
    expect(daysLabel(EVERY_DAY)).toBe("Tous les jours");
    expect(daysLabel(days(0, 1, 2, 3, 4))).toBe("Du lundi au vendredi");
    expect(daysLabel(days(5, 6))).toBe("Le samedi et le dimanche");
    expect(daysLabel(days(2))).toBe("Le mercredi");
    expect(daysLabel(days(0, 2, 4))).toBe("Lundi, mercredi et vendredi");
  });
});

describe("routine times", () => {
  it("needs a start and a later end on the same day, on the quarter hour", () => {
    expect(isWindow(1140, 1260)).toBe(true);
    expect(isWindow(1260, 1140)).toBe(false);
    expect(isWindow(1140, 1140)).toBe(false);
    expect(isWindow(1140, 1250)).toBe(false);
    expect(isWindow(-15, 60)).toBe(false);
    expect(isWindow(1380, 1440)).toBe(false);
    expect(isWindow(0, 1425)).toBe(true);
  });

  it("writes a time for people and for a field", () => {
    expect(timeLabel(1140)).toBe("19 h");
    expect(timeLabel(495)).toBe("8 h 15");
    expect(timeValue(495)).toBe("08:15");
  });

  it("offers every quarter hour of the day", () => {
    const choices = timeChoices();
    expect(choices).toHaveLength(96);
    expect(choices[0]).toBe(0);
    expect(choices.at(-1)).toBe(1425);
  });
});

describe("routine summary", () => {
  it("says a routine in one line", () => {
    expect(gesturesText(1)).toBe("1 geste");
    expect(
      routineSummary({
        days: EVERY_DAY,
        startsMinutes: 1140,
        endsMinutes: 1260,
        tasks: ["a", "b"],
        points: 10,
      }),
    ).toBe("Tous les jours · 19 h – 21 h · 2 gestes · 10 points");
    expect(
      routineSummary({ days: 1, startsMinutes: 480, endsMinutes: 495, tasks: ["a"], points: 1 }),
    ).toBe("Le lundi · 8 h – 8 h 15 · 1 geste · 1 point");
  });
});
