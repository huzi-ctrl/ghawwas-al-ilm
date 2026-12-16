import { describe, expect, it } from "vitest";
import { dailyQuestions, diveNumberAt, msUntilNextDive, nextDiveAt, todayFromDevice } from "./daily";
import { dealDailyQuestions } from "./dailyDeal";
import { CATEGORIES, QUESTIONS } from "./questions";
import { QUESTIONS_PER_GAME } from "./scoring";
import { dailyStreak, deeperThanShare, scoreCurve } from "./stats";

const at = (...a: [number, number, number, number?, number?, number?]) => Date.UTC(...a);

describe("dive numbers, by UK time", () => {
  it("counts from Dive #1 on 14 December 2026", () => {
    expect(diveNumberAt(at(2026, 11, 14, 0, 0, 1))).toBe(1);
    expect(diveNumberAt(at(2026, 11, 14, 23, 59, 59))).toBe(1);
    expect(diveNumberAt(at(2026, 11, 15, 0, 0, 0))).toBe(2);
    expect(diveNumberAt(at(2027, 0, 1, 12))).toBe(19);
    expect(diveNumberAt(at(2027, 11, 14, 12))).toBe(366);
  });

  it("never goes below 1 for a clock set in the past", () => {
    expect(diveNumberAt(at(2020, 0, 1))).toBe(1);
  });

  it("follows British Summer Time: the day turns at 23:00 UTC in summer", () => {
    expect(diveNumberAt(at(2027, 5, 1, 22, 59))).toBe(170); // 23:59 on 1 June in London
    expect(diveNumberAt(at(2027, 5, 1, 23, 0))).toBe(171); // midnight, 2 June
  });

  it("opens the next dive at midnight in London, across the clock changes", () => {
    expect(nextDiveAt(at(2026, 11, 14, 23, 0))).toBe(at(2026, 11, 15));
    expect(nextDiveAt(at(2027, 5, 1, 12))).toBe(at(2027, 5, 1, 23)); // summer: midnight BST
    expect(nextDiveAt(at(2027, 2, 27, 12))).toBe(at(2027, 2, 28)); // clocks go forward on 28 March
    expect(nextDiveAt(at(2027, 2, 28, 12))).toBe(at(2027, 2, 28, 23));
    expect(nextDiveAt(at(2027, 9, 30, 12))).toBe(at(2027, 9, 30, 23)); // clocks go back on 31 October
    expect(nextDiveAt(at(2027, 9, 31, 12))).toBe(at(2027, 10, 1));
  });

  it("counts down with the server's clock, not the device's", () => {
    const today = { dive: 1, questionIds: null, nextAt: at(2026, 11, 15), offsetMs: 0, source: "server" as const };
    expect(msUntilNextDive(today, at(2026, 11, 14, 23))).toBe(3_600_000);
    // The device runs an hour fast: the server's clock still says an hour to go.
    expect(msUntilNextDive({ ...today, offsetMs: -3_600_000 }, at(2026, 11, 15, 0))).toBe(3_600_000);
    expect(msUntilNextDive(today, at(2026, 11, 16))).toBe(0);
  });

  it("works the day out from the device only for the copy of the game with no server", () => {
    expect(todayFromDevice(at(2026, 11, 15, 9))).toMatchObject({ dive: 2, questionIds: null, source: "device" });
  });
});

describe("dailyQuestions", () => {
  it("uses the server's questions, in its order", () => {
    const ids = [QUESTIONS[3].id, QUESTIONS[0].id, QUESTIONS[9].id];
    expect(dailyQuestions(5, ids).map((q) => q.id)).toEqual(ids);
  });

  it("deals the same seven questions for everyone on a given day when there is no server", () => {
    const a = dailyQuestions(12).map((q) => q.id);
    expect(dailyQuestions(12).map((q) => q.id)).toEqual(a);
    expect(a).toHaveLength(7);
    expect(dailyQuestions(13).map((q) => q.id)).not.toEqual(a);
  });

  it("does not depend on the order of the bank", () => {
    const reversed = [...QUESTIONS].reverse();
    expect(dealDailyQuestions(40, reversed, 7).map((q) => q.id)).toEqual(dealDailyQuestions(40, QUESTIONS, 7).map((q) => q.id));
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
