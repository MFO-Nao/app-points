import { describe, expect, it } from "vitest";
import {
  canLaunchMission,
  durationLabel,
  isRunning,
  missionStatus,
  nextEnd,
  visibleMissions,
  remainingRatio,
  remainingText,
  runningCountText,
  runningMissions,
} from "./mission";

const NOW = new Date("2026-12-16T10:00:00.000Z");
const at = (minutes: number, seconds = 0) =>
  new Date(NOW.getTime() + minutes * 60_000 + seconds * 1000);

describe("isRunning", () => {
  it("runs until its end, not a millisecond more", () => {
    expect(isRunning({ endsAt: at(1), done: false }, NOW)).toBe(true);
    expect(isRunning({ endsAt: NOW, done: false }, NOW)).toBe(false);
    expect(isRunning({ endsAt: at(-1), done: false }, NOW)).toBe(false);
  });

  it("stops once done, even with time left", () => {
    expect(isRunning({ endsAt: at(60), done: true }, NOW)).toBe(false);
  });
});

describe("missionStatus", () => {
  it("runs until its end, then is over, unless done", () => {
    expect(missionStatus({ endsAt: at(0, 1), done: false }, NOW)).toBe("running");
    expect(missionStatus({ endsAt: NOW, done: false }, NOW)).toBe("expired");
    expect(missionStatus({ endsAt: at(-60), done: false }, NOW)).toBe("expired");
    expect(missionStatus({ endsAt: at(60), done: true }, NOW)).toBe("done");
    expect(missionStatus({ endsAt: at(-60), done: true }, NOW)).toBe("done");
  });
});

describe("visibleMissions", () => {
  it("shows those running, ending first first, then those over, latest first; never those done", () => {
    const missions = [
      { id: "late", endsAt: at(60), done: false },
      { id: "old", endsAt: at(-120), done: false },
      { id: "done", endsAt: at(5), done: true },
      { id: "soon", endsAt: at(10), done: false },
      { id: "recent", endsAt: at(-1), done: false },
      { id: "recent2", endsAt: at(-1), done: false },
    ];
    expect(visibleMissions(missions, NOW).map(({ id }) => id)).toEqual([
      "soon",
      "late",
      "recent",
      "recent2",
      "old",
    ]);
  });
});

describe("nextEnd", () => {
  it("is the end of the first mission running, or none", () => {
    expect(
      nextEnd(
        [
          { id: "a", endsAt: at(30), done: false },
          { id: "b", endsAt: at(10), done: false },
          { id: "c", endsAt: at(5), done: true },
        ],
        NOW,
      ),
    ).toEqual(at(10));
    expect(nextEnd([{ id: "a", endsAt: at(-1), done: false }], NOW)).toBeNull();
  });
});

describe("remainingText", () => {
  it.each([
    [at(2 * 24 * 60 + 5 * 60), "encore 2 j 5 h"],
    [at(3 * 24 * 60), "encore 3 j"],
    // A day minus a second is still a day, rounded up.
    [at(24 * 60, -1), "encore 1 j"],
    [at(3 * 60 + 12), "encore 3 h 12"],
    [at(3 * 60 + 5), "encore 3 h 05"],
    [at(2 * 60), "encore 2 h"],
    [at(59), "encore 59 min"],
    [at(8), "encore 8 min"],
    [at(0, 1), "encore 1 min"],
    [NOW, "encore 0 min"],
    [at(-5), "encore 0 min"],
  ])("tells the time left until %s as « %s »", (endsAt, text) => {
    expect(remainingText(endsAt, NOW)).toBe(text);
  });
});

describe("remainingRatio", () => {
  const times = { createdAt: at(-30), endsAt: at(30) };

  it("goes from 1 at the start to 0 at the end", () => {
    expect(remainingRatio(times, at(-30))).toBe(1);
    expect(remainingRatio(times, NOW)).toBe(0.5);
    expect(remainingRatio(times, at(30))).toBe(0);
  });

  it("stays between 0 and 1, whatever the clocks say", () => {
    expect(remainingRatio(times, at(-60))).toBe(1);
    expect(remainingRatio(times, at(60))).toBe(0);
    expect(remainingRatio({ createdAt: NOW, endsAt: NOW }, NOW)).toBe(0);
  });
});

describe("runningMissions", () => {
  it("keeps the missions still running, the one ending first first", () => {
    const missions = [
      { id: "b", endsAt: at(60), done: false },
      { id: "over", endsAt: at(-1), done: false },
      { id: "done", endsAt: at(5), done: true },
      { id: "c", endsAt: at(10), done: false },
      { id: "a", endsAt: at(60), done: false },
    ];
    expect(runningMissions(missions, NOW).map(({ id }) => id)).toEqual(["c", "a", "b"]);
  });
});

describe("canLaunchMission", () => {
  it("allows missions up to the most a child can have", () => {
    expect(canLaunchMission(0, 3)).toBe(true);
    expect(canLaunchMission(2, 3)).toBe(true);
    expect(canLaunchMission(3, 3)).toBe(false);
  });
});

describe("durationLabel", () => {
  it.each([
    [1, "1 minute"],
    [30, "30 minutes"],
    [60, "1 heure"],
    [180, "3 heures"],
    [1440, "1 jour"],
    [4320, "3 jours"],
    [10080, "1 semaine"],
    [20160, "2 semaines"],
    [90, "1 h 30"],
    [1081, "18 h 01"],
  ])("names %i minutes « %s »", (minutes, label) => {
    expect(durationLabel(minutes)).toBe(label);
  });
});

describe("runningCountText", () => {
  it("counts the missions running", () => {
    expect(runningCountText(1)).toBe("1 mission en cours");
    expect(runningCountText(3)).toBe("3 missions en cours");
  });
});
