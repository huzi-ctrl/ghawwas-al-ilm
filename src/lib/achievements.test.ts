import { describe, expect, it } from "vitest";
import { summariseDive } from "./achievements";
import type { RoundResult } from "./game";
import type { GradeId } from "./grades";
import { GRADE_POINTS } from "../config/rules";
import type { DiveRecord } from "./storage";

function round(questionId: string, grade: GradeId | null, extra: Partial<RoundResult> = {}): RoundResult {
  return {
    questionId,
    input: grade ? "typed" : null,
    outcome: grade ? "accepted" : "timeout",
    answerId: grade ? `${questionId}-answer` : null,
    grade,
    points: grade ? GRADE_POINTS[grade] : 0,
    method: grade ? "exact" : null,
    nearMiss: null,
    elapsedMs: 1000,
    ...extra,
  };
}

describe("the diving report", () => {
  it("adds up points, depth, the scholarly rank, the pearl and the deepest stage", () => {
    const results = [round("q1", "shaykhAlIslam"), round("q2", "muftiAmm"), round("q3", "mufti"), round("q4", "alim"), round("q5", "talib"), round("q6", null), round("q7", "mufti")];
    const s = summariseDive(results);
    expect(s.points).toBe(310);
    expect(s.depth).toBe(3100);
    // Grades 6, 5, 4, 3, 2 and 4 average 4: Mufti. The miss does not count.
    expect(s.scholarly).toEqual({ rank: "mufti", average: 4, counted: 6 });
    // 310 points is 3,100 m: the Deep (from 250 points), and its pearl.
    expect(s.stage.id).toBe("deep");
    expect(s.pearl.id).toBe("jiwan");
    expect(s.milestones.map((m) => m.id)).toEqual(["banks", "reefs", "deep"]);
  });

  it("counts answers and points for each grade, and every kind of outcome", () => {
    const results = [
      round("q1", "talib"),
      round("q2", "talib"),
      round("q3", "alim"),
      round("q4", null, { outcome: "rejected", input: "wrong" }),
      round("q5", null, { outcome: "pending", input: "not sure" }),
      round("q6", null, { outcome: "skipped" }),
      round("q7", null),
    ];
    const s = summariseDive(results);
    expect(s.grades.talib).toEqual({ count: 2, points: 20 });
    expect(s.grades.alim).toEqual({ count: 1, points: 25 });
    expect(s.grades.shaykhAlIslam).toEqual({ count: 0, points: 0 });
    expect(s).toMatchObject({ submitted: 5, correct: 3, rejected: 1, pending: 1, skipped: 1, outOfBreath: 1 });
  });

  it("counts answers not given in earlier dives as unique", () => {
    const earlier: DiveRecord = {
      id: "daily-1",
      mode: "daily",
      diveNumber: 1,
      at: 1,
      points: 10,
      grades: ["talib"],
      rounds: [round("q1", "talib")],
    };
    const s = summariseDive([round("q1", "talib"), round("q2", "alim")], [earlier], "daily-2");
    expect(s.correct).toBe(2);
    expect(s.uniqueValid).toBe(1);
  });

  it("awards achievements for rare answers, a full catch, answers beyond the list and a new deepest dive", () => {
    const results = ["q1", "q2", "q3", "q4", "q5", "q6", "q7"].map((q) => round(q, "shaykhAlIslam"));
    results[6] = round("q7", "muftiAmm", { method: "archive" });
    const earlier: DiveRecord = { id: "daily-1", mode: "daily", diveNumber: 1, at: 1, points: 300, grades: [] };
    const s = summariseDive(results, [earlier], "daily-2");
    expect(s.points).toBe(675);
    expect(s.pearl.id).toBe("durrah");
    expect(s.achievements.map((a) => a.id)).toEqual(["full-catch", "no-easy-answers", "three-rare", "two-shaykh", "archive", "deepest", "legendary"]);
  });

  it("awards the legendary pearl only at 600 points", () => {
    const below = ["q1", "q2", "q3", "q4", "q5"].map((q) => round(q, "shaykhAlIslam"));
    below.push(round("q6", "muftiAmm"), round("q7", null));
    expect(summariseDive(below).points).toBe(575);
    expect(summariseDive(below).pearl.id).toBe("danah");
    expect(summariseDive(below).achievements.map((a) => a.id)).not.toContain("legendary");

    const atThreshold = ["q1", "q2", "q3", "q4", "q5", "q6"].map((q) => round(q, "shaykhAlIslam"));
    atThreshold.push(round("q7", null));
    expect(summariseDive(atThreshold).points).toBe(600);
    expect(summariseDive(atThreshold).pearl.id).toBe("durrah");
    expect(summariseDive(atThreshold).achievements.map((a) => a.id)).toContain("legendary");
  });

  it("comes up with an empty shell from a dive without points", () => {
    const s = summariseDive(Array.from({ length: 7 }, (_, i) => round(`q${i}`, null)));
    expect(s.pearl.id).toBe("empty");
    expect(s.milestones).toEqual([]);
    expect(s.achievements).toEqual([]);
  });
});
