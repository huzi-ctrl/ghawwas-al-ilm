import { describe, expect, it } from "vitest";
import { DAILY_SCHEDULE, dailyQuestions, diveNumberFor, msUntilNextDive } from "./daily";
import { CATEGORIES, QUESTIONS } from "./questions";
import { QUESTIONS_PER_GAME } from "./scoring";
import { dailyStreak, deeperThanShare, scoreCurve } from "./stats";

describe("dive numbers", () => {
  it("counts from Dive #1 on 14 December 2026, by the local calendar", () => {
    expect(diveNumberFor(new Date(2026, 11, 14, 0, 0, 1))).toBe(1);
    expect(diveNumberFor(new Date(2026, 11, 14, 23, 59, 59))).toBe(1);
    expect(diveNumberFor(new Date(2026, 11, 15, 0, 0, 0))).toBe(2);
    expect(diveNumberFor(new Date(2027, 0, 1, 12))).toBe(19);
    expect(diveNumberFor(new Date(2027, 11, 14, 12))).toBe(366);
  });

  it("never goes below 1 for a clock set in the past", () => {
    expect(diveNumberFor(new Date(2020, 0, 1))).toBe(1);
  });

  it("counts calendar days across daylight-saving changes", () => {
    // The spring and autumn changes in Europe and North America fall in March and October/November.
    const days = (a: Date, b: Date) => diveNumberFor(b) - diveNumberFor(a);
    expect(days(new Date(2027, 2, 13, 12), new Date(2027, 2, 15, 12))).toBe(2);
    expect(days(new Date(2027, 9, 30, 12), new Date(2027, 10, 1, 12))).toBe(2);
  });

  it("opens the next dive at local midnight", () => {
    expect(msUntilNextDive(new Date(2026, 11, 14, 23, 0, 0))).toBe(3_600_000);
    expect(msUntilNextDive(new Date(2026, 11, 14, 0, 0, 0))).toBe(86_400_000);
  });
});

describe("dailyQuestions", () => {
  it("is the same seven questions for everyone on a given day", () => {
    const a = dailyQuestions(12).map((q) => q.id);
    const b = dailyQuestions(12).map((q) => q.id);
    expect(a).toEqual(b);
    expect(a).toHaveLength(7);
    expect(dailyQuestions(13).map((q) => q.id)).not.toEqual(a);
  });

  it("does not depend on the order of the bank", () => {
    const reversed = [...QUESTIONS].reverse();
    expect(dailyQuestions(40, reversed).map((q) => q.id)).toEqual(dailyQuestions(40).map((q) => q.id));
  });

  it("covers seven different categories every day", () => {
    for (let n = 1; n <= 120; n++) {
      const dive = dailyQuestions(n);
      expect(new Set(dive.map((q) => q.category)).size, `dive ${n}`).toBe(7);
      expect(new Set(dive.map((q) => q.id)).size, `dive ${n}`).toBe(7);
    }
  });

  it("uses every question in a category before repeating one", () => {
    const seen = new Map<string, string[]>();
    for (let n = 1; n <= 200; n++) {
      for (const q of dailyQuestions(n)) seen.set(q.category, [...(seen.get(q.category) ?? []), q.id]);
    }
    for (const [category, ids] of seen) {
      const size = QUESTIONS.filter((q) => q.category === category).length;
      for (let start = 0; start + size <= ids.length; start += size) {
        expect(new Set(ids.slice(start, start + size)).size, category).toBe(size);
      }
    }
  });

  it("brings every category round equally often", () => {
    const counts = new Map<string, number>();
    for (let n = 1; n <= 90; n++) for (const q of dailyQuestions(n)) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
    // 90 dives of seven questions, shared evenly by the categories.
    expect(counts.size).toBe(CATEGORIES.length);
    expect(new Set(counts.values())).toEqual(new Set([(90 * QUESTIONS_PER_GAME) / CATEGORIES.length]));
  });
});

describe("personal stats", () => {
  const dive = (id: string, points: number, mode: "daily" | "practice" = "practice", diveNumber: number | null = null) => ({
    id,
    points,
    mode,
    diveNumber,
  });

  it("compares a dive only with the player's other dives", () => {
    expect(deeperThanShare([dive("a", 300)], dive("a", 300))).toBeNull();
    const history = [dive("a", 100), dive("b", 200), dive("c", 400), dive("d", 250)];
    expect(deeperThanShare(history, dive("d", 250))).toEqual({ percent: 67, others: 3 });
  });

  it("counts a daily streak up to today, or up to yesterday while today is open", () => {
    const history = [dive("d1", 1, "daily", 1), dive("d2", 1, "daily", 2), dive("d3", 1, "daily", 3), dive("p", 1)];
    expect(dailyStreak(history, 3)).toBe(3);
    expect(dailyStreak(history, 4)).toBe(3);
    expect(dailyStreak(history, 5)).toBe(0);
    expect(dailyStreak([], 1)).toBe(0);
  });

  it("draws a curve that peaks at 1 near the scores", () => {
    const curve = scoreCurve([350], 15);
    expect(Math.max(...curve)).toBe(1);
    expect(curve.indexOf(1)).toBe(7);
    expect(scoreCurve([], 5)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("the frozen daily schedule", () => {
  it("serves each scheduled day exactly as frozen, whatever the bank holds now", () => {
    expect(DAILY_SCHEDULE.dives.length).toBeGreaterThan(30);
    for (const n of [1, 2, 30, DAILY_SCHEDULE.dives.length]) {
      expect(dailyQuestions(n).map((q) => q.id), `dive ${n}`).toEqual(DAILY_SCHEDULE.dives[n - 1]);
    }
  });

  it("schedules seven different categories every day", () => {
    DAILY_SCHEDULE.dives.forEach((ids, i) => {
      const dive = dailyQuestions(i + 1);
      expect(new Set(dive.map((q) => q.category)).size, `dive ${i + 1}`).toBe(7);
    });
  });

  it("deals days past the end of the schedule from the current bank", () => {
    const beyond = DAILY_SCHEDULE.dives.length + 10;
    expect(dailyQuestions(beyond).map((q) => q.id)).toEqual(dailyQuestions(beyond, QUESTIONS).map((q) => q.id));
  });
});
