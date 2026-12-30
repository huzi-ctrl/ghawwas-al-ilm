import { describe, expect, it } from "vitest";
import { dailyQuestions, diveNumberAt, msUntilNextDive, nextDiveAt, todayFromDevice } from "./daily";
import { dealDailyQuestions, dealSchedule, EASIER_FIRST_FROM, easierFirst, LOOKALIKE_GAP, weekStartDive } from "./dailyDeal";
import { CATEGORIES, QUESTIONS } from "./questions";
import { QUESTIONS_PER_GAME } from "./scoring";
import { dailyStreak, dailyStreakInfo, deeperThanShare, scoreCurve } from "./stats";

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

describe("the frozen schedule", () => {
  const pool = ["a", "b", "c", "d"].flatMap((category) => Array.from({ length: 6 }, (_, i) => ({ id: `${category}${i}`, category })));
  const options = { today: 5, keep: 8, until: 60, count: 2, categoryOf: (id: string) => id[0] };
  const previous = Array.from({ length: 20 }, (_, i) => [`a${i % 2}`, `b${i % 2}`]);

  it("never changes a day up to today, or the next one, even for a close repeat", () => {
    expect(dealSchedule(previous, pool, options).slice(0, 6)).toEqual(previous.slice(0, 6));
  });

  it("swaps only the question that can no longer be asked, and never on a day already opened", () => {
    const dives = dealSchedule(previous, pool.filter((q) => q.id !== "a1"), options);
    expect(dives.slice(0, 5)).toEqual(previous.slice(0, 5));
    expect(dives[5][0]).toMatch(/^a[^1]$/);
    expect(dives[5][1]).toBe(previous[5][1]);
    expect(dives.slice(5).flat()).not.toContain("a1");
  });

  it("asks every question, new ones first, and keeps repeats apart", () => {
    const dives = dealSchedule(previous, pool, options);
    expect(new Set(dives.flat()).size).toBe(pool.length);
    const last = new Map<string, number>();
    dives.forEach((ids, i) => {
      expect(new Set(ids).size).toBe(2);
      for (const id of ids) {
        if (i >= 12) expect(i - (last.get(id) ?? -99), `${id} on day ${i + 1}`).toBeGreaterThanOrEqual(6);
        last.set(id, i);
      }
    });
  });

  it("swaps a close repeat from two days after today, for a question no kept day has", () => {
    const mixed = [["a0"], ["a1"], ["a2"], ["a3"], ["a0"], ["a1"], ["a2"], ["a4"], ["a5"]].map((ids, i) => [...ids, `b${i}`]);
    const wide = ["a", "b"].flatMap((category) => Array.from({ length: 40 }, (_, i) => ({ id: `${category}${i}`, category })));
    const dives = dealSchedule(mixed, wide, { ...options, today: 5, keep: 9 });
    expect(dives.slice(0, 6)).toEqual(mixed.slice(0, 6)); // today, and tomorrow, stay
    expect(dives[6][0]).toMatch(/^a/);
    expect(mixed.flat()).not.toContain(dives[6][0]);
    expect(dives[6][1]).toBe("b6");
    expect(dives.slice(7, 9)).toEqual(mixed.slice(7, 9));
    expect(dealSchedule(dives, wide, { ...options, today: 5, keep: 9 })).toEqual(dives);
  });

  it("asks a small category less often, so its questions rest as long as the others'", () => {
    const sizes: Record<string, number> = { a: 40, b: 40, c: 40, d: 12 };
    const uneven = Object.entries(sizes).flatMap(([category, n]) => Array.from({ length: n }, (_, i) => ({ id: `${category}${i}`, category })));
    const dives = dealSchedule([], uneven, { today: 0, keep: 0, until: 200, count: 2, categoryOf: (id) => id[0] });
    const last = new Map<string, number>();
    dives.forEach((ids, i) => {
      expect(new Set(ids.map((id) => id[0])).size).toBe(2);
      for (const id of ids) {
        if (last.has(id)) expect(i - last.get(id)!, id).toBeGreaterThanOrEqual(45); // 66 at best
        last.set(id, i);
      }
    });
  });

  it("keeps questions that nearly ask the same thing apart", () => {
    const alike = (x: { id: string }, y: { id: string }) => x.id.slice(1) === y.id.slice(1);
    const wide = ["a", "b"].flatMap((category) => Array.from({ length: 40 }, (_, i) => ({ id: `${category}${i}`, category })));
    const dives = dealSchedule([], wide, { ...options, today: 0, keep: 0, until: 30, alike });
    dives.forEach((ids, i) => {
      const near = dives.slice(Math.max(0, i - LOOKALIKE_GAP + 1), i).flat().map((id) => id.slice(1));
      expect(ids[0].slice(1)).not.toBe(ids[1].slice(1));
      for (const id of ids) expect(near, `${id} on day ${i + 1}`).not.toContain(id.slice(1));
    });
  });

  it("gives the same schedule whatever order the bank is in", () => {
    expect(dealSchedule(previous, [...pool].reverse(), options)).toEqual(dealSchedule(previous, pool, options));
  });
});

describe("the mix of a dive", () => {
  const levels = ["easy", "medium", "hard"] as const;
  // Like the bank: few easy questions, many hard ones, and a category ("j") with no easy question at all.
  const sizes = { easy: 10, medium: 20, hard: 17 };
  const pool = [..."abcdefghij"].flatMap((category) =>
    levels
      .filter((difficulty) => !(category === "j" && difficulty === "easy"))
      .flatMap((difficulty) => Array.from({ length: sizes[difficulty] }, (_, i) => ({ id: `${category}-${difficulty}-${i}`, category, difficulty })))
  );
  const options = { today: 0, keep: 0, until: 300, count: 7, categoryOf: (id: string) => id[0], mix: { easy: 2, hard: 2 } };
  const mixOf = (ids: string[]) => ids.map((id) => id.split("-")[1]);
  const gentle = ["easy", "easy", "medium", "medium", "medium", "hard", "hard"];

  it("starts with two easy questions and ends with no more than two hard ones, from seven categories", () => {
    const dives = dealSchedule([], pool, options);
    dives.forEach((ids, i) => {
      expect(mixOf(ids), `dive ${i + 1}`).toEqual(gentle);
      expect(new Set(ids.map((id) => id[0])).size, `dive ${i + 1}`).toBe(7);
    });
  });

  it("still asks every question, and rests each nearly as long as its difficulty allows", () => {
    const dives = dealSchedule([], pool, options);
    expect(new Set(dives.flat()).size).toBe(pool.length);
    const best = { easy: 90 / 2, medium: 200 / 3, hard: 170 / 2 };
    const last = new Map<string, number>();
    dives.forEach((ids, i) => {
      for (const id of ids) {
        const difficulty = id.split("-")[1] as keyof typeof best;
        if (last.has(id)) expect(i - last.get(id)!, id).toBeGreaterThanOrEqual(best[difficulty] * 0.75);
        last.set(id, i);
      }
    });
  });

  it("keeps the mix and the seven categories when a kept day loses a question", () => {
    const previous = dealSchedule([], pool, { ...options, until: 20 });
    for (const gone of previous[9]) {
      const dives = dealSchedule(previous, pool.filter((q) => q.id !== gone), { ...options, today: 5, keep: 12, until: 20 });
      expect(dives[9]).not.toContain(gone);
      expect(dives[9].filter((id) => previous[9].includes(id))).toHaveLength(6);
      expect(mixOf(dives[9]), gone).toEqual(gentle);
      expect(new Set(dives[9].map((id) => id[0])).size, gone).toBe(7);
    }
  });

  it("deals without the mix when the questions cannot give it", () => {
    const noEasy = pool.filter((q) => q.difficulty !== "easy");
    for (const ids of dealSchedule([], noEasy, { ...options, until: 20 })) expect(new Set(ids).size).toBe(7);
  });
});

describe("the order of a dive", () => {
  const answers = (common: number) => [
    ...Array.from({ length: common }, () => ({ level: 1 })),
    { level: 6 },
    { level: 1, archive: "old" },
  ];

  it("goes from easy to hard, and by well-known answers within a difficulty", () => {
    const questions = [
      { id: "hard", difficulty: "hard" as const, answers: answers(30) },
      { id: "medium-few", difficulty: "medium" as const, answers: answers(5) },
      { id: "easy", difficulty: "easy" as const, answers: answers(3) },
      { id: "medium-many", difficulty: "medium" as const, answers: answers(12) },
    ];
    expect(easierFirst(questions).map((q) => q.id)).toEqual(["easy", "medium-many", "medium-few", "hard"]);
    expect(questions[0].id).toBe("hard"); // the list given is left alone
  });

  it("holds for every dive the game deals itself, from the day it starts", () => {
    for (let n = EASIER_FIRST_FROM; n < EASIER_FIRST_FROM + 60; n++) {
      const dive = dailyQuestions(n);
      expect(dive.map((q) => q.id), `dive ${n}`).toEqual(easierFirst(dive).map((q) => q.id));
    }
  });

  it("holds for newly dealt days of the schedule, and leaves the kept days as they were", () => {
    const levels = ["hard", "medium", "easy"] as const;
    const pool = levels.flatMap((difficulty) => Array.from({ length: 4 }, (_, i) => ({ id: `${difficulty}${i}`, category: difficulty, difficulty })));
    const previous = Array.from({ length: 6 }, () => ["hard0", "medium0", "easy0"]);
    const dives = dealSchedule(previous, pool, { today: 3, keep: 4, until: 30, count: 3, categoryOf: (id) => id.slice(0, -1) });
    expect(dives.slice(0, 4)).toEqual(previous.slice(0, 4));
    for (const ids of dives.slice(4)) expect(ids.map((id) => id.slice(0, -1))).toEqual(["easy", "medium", "hard"]);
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
    // Missing yesterday (dive 4) is forgiven by the streak saver; two missed days are not.
    expect(dailyStreak(history, 5)).toBe(3);
    expect(dailyStreak(history, 6)).toBe(0);
    expect(dailyStreak([], 1)).toBe(0);
  });

  it("forgives one missed day in 30 dives, and never two in a row", () => {
    const daily = (...dives: number[]) => dives.map((n) => dive(`d${n}`, 1, "daily", n));
    // Dives 1–10 except 5: one day saved.
    expect(dailyStreakInfo(daily(1, 2, 3, 4, 6, 7, 8, 9, 10), 10)).toEqual({ days: 9, saved: [5] });
    // A second miss within 30 dives ends the streak there.
    expect(dailyStreakInfo(daily(1, 2, 4, 5, 6, 8, 9, 10), 10)).toEqual({ days: 6, saved: [7] });
    // Misses 30 dives apart are both forgiven.
    const long = Array.from({ length: 70 }, (_, i) => i + 1).filter((n) => n !== 20 && n !== 50);
    expect(dailyStreakInfo(daily(...long), 70)).toEqual({ days: 68, saved: [50, 20] });
  });

  it("draws a curve that peaks at 1 near the scores", () => {
    const curve = scoreCurve([350], 15);
    expect(Math.max(...curve)).toBe(1);
    expect(curve.indexOf(1)).toBe(7);
    expect(scoreCurve([], 5)).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("weeks run Monday to Sunday", () => {
  it("finds the Monday dive of a dive's week", () => {
    // Dive #1 is Monday 14 December 2026.
    expect([1, 2, 7].map(weekStartDive)).toEqual([1, 1, 1]);
    expect([8, 10, 14].map(weekStartDive)).toEqual([8, 8, 8]);
    expect(weekStartDive(15)).toBe(15);
  });
});
