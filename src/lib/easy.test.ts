import { describe, expect, it } from "vitest";
import { EASY_QUESTIONS } from "./daily";
import { dailyDiveId, EASY_EXCLUDED, EASY_MIN_COMMON_ANSWERS, isEasyQuestion } from "./easy";
import { gameReducer, initialGameState, timeLeft, EASY_ANSWER_MS, EASY_PREVIEW_MS, ANSWER_MS } from "./game";
import { QUESTIONS } from "./questions";
import { dailyStreak } from "./stats";
import schedule from "../data/daily-schedule.json";
import { diveNumberAt } from "./dailyDeal";

describe("easy mode", () => {
  it("asks only questions with many common answers, never the specialist subjects", () => {
    expect(EASY_QUESTIONS.length).toBeGreaterThanOrEqual(60);
    for (const q of EASY_QUESTIONS) {
      expect(EASY_EXCLUDED.has(q.id), q.id).toBe(false);
      expect(q.answers.filter((a) => a.level <= 2).length, q.id).toBeGreaterThanOrEqual(EASY_MIN_COMMON_ANSWERS);
    }
    // Every subject is represented, so an easy dive can be varied.
    expect(new Set(EASY_QUESTIONS.map((q) => q.category)).size).toBe(new Set(QUESTIONS.map((q) => q.category)).size);
    expect(isEasyQuestion({ id: "arabic-prosody", answers: Array.from({ length: 20 }, () => ({ level: 1 })) })).toBe(false);
    // Famous names, but the question is really about dates.
    expect(isEasyQuestion({ id: "scholars-died-3", answers: Array.from({ length: 20 }, () => ({ level: 1 })) })).toBe(false);
  });

  it("has an easy daily dive for every scheduled day, made only of easy questions", () => {
    const s = schedule as { dives: string[][]; easy: string[][] };
    expect(s.easy.length).toBeGreaterThanOrEqual(s.dives.length);
    const easy = new Set(EASY_QUESTIONS.map((q) => q.id));
    // From tomorrow on: a question retired today is still asked today.
    for (const ids of s.easy.slice(diveNumberAt(Date.now()))) for (const id of ids) expect(easy.has(id), id).toBe(true);
  });

  it("gives longer to read and a longer breath", () => {
    const now = 1_000_000;
    let s = gameReducer(initialGameState, { type: "start", questions: QUESTIONS.slice(0, 7), now, easy: true });
    expect(timeLeft(s)).toBe(EASY_PREVIEW_MS);
    s = gameReducer(s, { type: "tick", now: now + EASY_PREVIEW_MS });
    expect(s.phase).toBe("answering");
    expect(timeLeft(s)).toBe(EASY_ANSWER_MS);
    expect(EASY_ANSWER_MS).toBeGreaterThan(ANSWER_MS);
  });

  it("keeps easy daily dives apart: their own id and their own streak", () => {
    expect(dailyDiveId(4, true)).toBe("easy-4");
    expect(dailyDiveId(4, false)).toBe("daily-4");
    const history = [
      { mode: "daily" as const, diveNumber: 3, easy: true },
      { mode: "daily" as const, diveNumber: 4, easy: true },
      { mode: "daily" as const, diveNumber: 4 },
    ];
    expect(dailyStreak(history, 4, true)).toBe(2);
    expect(dailyStreak(history, 4, false)).toBe(1);
  });
});
