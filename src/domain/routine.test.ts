import { describe, expect, it } from "vitest";
import {
  areRoutineTasks,
  routineProgressText,
  tickedIndexes,
  doneText,
  finishedText,
  isShowing,
  localDay,
  minutesOf,
  nextRoutineChange,
  showingRoutines,
  untilText,
  gesturesText,
  routineSummary,
  routinesOfDay,
  todayRoutinesText,
  unfoldedRoutines,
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

describe("routine on the clock", () => {
  // Friday 18 December 2026, on the phone's clock.
  const at = (hours: number, minutes = 0, date = 18) => new Date(2026, 11, date, hours, minutes);
  const evening = { days: EVERY_DAY, startsMinutes: 1140, endsMinutes: 1260 };
  const weekEnd = { days: (1 << 5) | (1 << 6), startsMinutes: 480, endsMinutes: 540 };

  it("names the phone's day", () => {
    expect(localDay(at(23, 59))).toBe("2026-12-18");
    expect(localDay(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(minutesOf(at(19, 15))).toBe(1155);
  });

  it("shows a routine from its start until just before its end, on its days", () => {
    expect(isShowing(evening, at(18, 59))).toBe(false);
    expect(isShowing(evening, at(19))).toBe(true);
    expect(isShowing(evening, at(20, 59))).toBe(true);
    expect(isShowing(evening, at(21))).toBe(false);
    // Friday is not a day of the week-end routine; Saturday is.
    expect(isShowing(weekEnd, at(8, 30))).toBe(false);
    expect(isShowing(weekEnd, at(8, 30, 19))).toBe(true);
  });

  it("stacks the routines showing, the one ending first on top", () => {
    const late = { ...evening, endsMinutes: 1320, name: "late" };
    const soon = { ...evening, name: "soon" };
    expect(
      showingRoutines([late, soon, weekEnd], at(20)).map(({ endsMinutes }) => endsMinutes),
    ).toEqual([1260, 1320]);
    expect(showingRoutines([late, soon], at(10))).toEqual([]);
  });

  it("knows when the routines on screen next change", () => {
    expect(nextRoutineChange([], at(10))).toBeNull();
    expect(nextRoutineChange([evening, weekEnd], at(10))).toEqual(at(19));
    expect(nextRoutineChange([evening], at(19, 30))).toEqual(at(21));
    // Nothing more today: at midnight, another day begins.
    expect(nextRoutineChange([evening], at(21))).toEqual(new Date(2026, 11, 19));
    expect(nextRoutineChange([weekEnd], at(7))).toEqual(new Date(2026, 11, 19));
  });

  it("tells the end and the progress", () => {
    expect(untilText(1260)).toBe("jusqu'à 21 h");
    expect(doneText(0, 4)).toBe("0 geste fait sur 4");
    expect(doneText(2, 4)).toBe("2 gestes faits sur 4");
  });
});

describe("routine ticks", () => {
  const routine = { id: "r", tasks: ["Dents", "Pyjama", "Livre"] };
  const tick = (taskIndex: number, day = "2026-12-18", routineId = "r") => ({
    routineId,
    day,
    taskIndex,
  });

  it("reads the gestures ticked today, once each, in order, for this routine only", () => {
    expect(
      tickedIndexes(
        [tick(2), tick(0), tick(0), tick(1, "2026-12-17"), tick(1, "2026-12-18", "other"), tick(5)],
        routine,
        "2026-12-18",
      ),
    ).toEqual([0, 2]);
    expect(tickedIndexes([], routine, "2026-12-18")).toEqual([]);
    expect(routineProgressText(2, 4)).toBe("Routine : 2/4");
  });
});

describe("finishedText", () => {
  it("congratulates the child with the routine and its points", () => {
    expect(finishedText("Léo", "Routine du soir", 10)).toBe(
      "Bravo Léo ! Routine du soir terminée · +10 points",
    );
    expect(finishedText("Léo", "Dents", 1)).toBe("Bravo Léo ! Dents terminée · +1 point");
  });
});

describe("routinesOfDay", () => {
  it("keeps the routines that come back on the day", () => {
    // 2026-12-18 is a Friday: bit 4.
    const friday = new Date(2026, 11, 18, 12);
    const routines = [{ days: EVERY_DAY }, { days: 1 << 4 }, { days: (1 << 5) | (1 << 6) }];
    expect(routinesOfDay(routines, friday)).toEqual([routines[0], routines[1]]);
  });
});

describe("todayRoutinesText", () => {
  it("counts the routines of the day", () => {
    expect(todayRoutinesText(0)).toBe("Aucune aujourd'hui");
    expect(todayRoutinesText(2)).toBe("2 aujourd'hui");
  });
});

describe("unfoldedRoutines", () => {
  const routines = [
    { id: "a", finished: false },
    { id: "b", finished: true },
    { id: "c", finished: false },
  ];

  it("unfolds the first unfinished routine, and the finished ones", () => {
    expect(unfoldedRoutines(routines, null)).toEqual(["a", "b"]);
  });

  it("unfolds the one chosen instead, folding the first again", () => {
    expect(unfoldedRoutines(routines, "c")).toEqual(["b", "c"]);
  });

  it("forgets a choice that is finished, or gone", () => {
    expect(unfoldedRoutines(routines, "b")).toEqual(["a", "b"]);
    expect(unfoldedRoutines(routines, "gone")).toEqual(["a", "b"]);
  });

  it("unfolds nothing more when all are finished", () => {
    expect(unfoldedRoutines([{ id: "b", finished: true }], null)).toEqual(["b"]);
    expect(unfoldedRoutines([], null)).toEqual([]);
  });
});
