import { beforeEach, describe, expect, it } from "vitest";
import type { RoundResult } from "./game";
import {
  clearHistory,
  savedRound,
  exportSave,
  importSave,
  loadAskedQuestionIds,
  loadDailyProgress,
  loadHistory,
  loadReviewQueue,
  loadSettings,
  markQuestionAsked,
  queueForReview,
  recordDive,
  saveDailyProgress,
  saveReviewQueue,
  saveSettings,
  type DiveRecord,
} from "./storage";
import { dailyStreak } from "./stats";

// A minimal in-memory localStorage for the Node test environment.
const memory = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: (i: number) => [...memory.keys()][i] ?? null,
  get length() {
    return memory.size;
  },
} as Storage;

const round: RoundResult = {
  questionId: "quran-surahs",
  input: "Yasin",
  outcome: "accepted",
  answerId: "surah-36",
  answerText: null,
  grade: "talib",
  points: 10,
  method: "exact",
  nearMiss: null,
  elapsedMs: 4000,
  check: null,
};

function dive(n: number, extra: Partial<DiveRecord> = {}): DiveRecord {
  return { id: `practice-${n}`, mode: "practice", diveNumber: null, at: n, points: n % 700, grades: ["talib"], rounds: [round], ...extra };
}

beforeEach(() => memory.clear());

describe("dive history", () => {
  it("starts empty and records dives oldest first, replacing a dive with the same id", () => {
    expect(loadHistory()).toEqual([]);
    recordDive(dive(20));
    recordDive(dive(10));
    recordDive({ ...dive(20), points: 99 });
    expect(loadHistory().map((d) => [d.id, d.points])).toEqual([
      ["practice-10", 10],
      ["practice-20", 99],
    ]);
  });

  it("keeps a year of dives, with full answers only for the latest thirty", () => {
    for (let n = 1; n <= 400; n++) recordDive(dive(n));
    const history = loadHistory();
    expect(history).toHaveLength(365);
    expect(history.filter((d) => d.rounds).map((d) => d.at)).toEqual(Array.from({ length: 30 }, (_, i) => 371 + i));
  });

  it("never lets practice dives push out daily dives, which the streak is counted from", () => {
    const daily = Array.from({ length: 20 }, (_, i) => dive(i + 1, { id: `daily-${i + 1}`, mode: "daily", diveNumber: i + 1, rounds: undefined }));
    const practice = Array.from({ length: 380 }, (_, i) => dive(100 + i, { rounds: undefined }));
    localStorage.setItem("islamic-krillion.dives.v2", JSON.stringify([...daily, ...practice]));
    const history = recordDive(dive(1000));
    expect(history.filter((d) => d.mode === "daily")).toHaveLength(20);
    expect(history.filter((d) => d.mode === "practice")).toHaveLength(365);
    expect(history.at(-1)!.id).toBe("practice-1000");
    expect(dailyStreak(history, 20)).toBe(20);
  });

  it("turns the version 1 best dives into practice dives", () => {
    localStorage.setItem("islamic-krillion.best-dives.v1", JSON.stringify([{ at: 5, points: 120, tiers: ["rare", null] }]));
    expect(loadHistory()).toEqual([{ id: "practice-5", mode: "practice", diveNumber: null, at: 5, points: 120, grades: ["mufti", null] }]);
  });

  it("reads dives saved before the five grades, keeping their points", () => {
    const oldRound = { questionId: "quran-surahs", input: "Yasin", outcome: "accepted", answerId: "surah-36", tier: "deepCut", points: 85, method: "exact", nearMiss: null, elapsedMs: 4000 };
    const oldDive = { id: "daily-3", mode: "daily", diveNumber: 3, at: 9, points: 85, tiers: ["deepCut", null], questionIds: ["quran-surahs"], rounds: [oldRound] };
    localStorage.setItem("islamic-krillion.dives.v2", JSON.stringify([oldDive]));
    const [read] = loadHistory();
    expect(read.points).toBe(85);
    expect(read.grades).toEqual(["muftiAmm", null]);
    expect(read.rounds?.[0]).toMatchObject({ grade: "muftiAmm", points: 85, outcome: "accepted" });
    // Saving again writes the new format, which reads back the same.
    recordDive(read);
    expect(loadHistory()).toEqual([read]);
  });

  it("ignores damaged entries and clears everything on request", () => {
    localStorage.setItem("islamic-krillion.dives.v2", JSON.stringify([dive(1), { id: 3 }, "x"]));
    expect(loadHistory()).toHaveLength(1);
    clearHistory();
    expect(loadHistory()).toEqual([]);
  });
});

describe("daily progress and settings", () => {
  it("saves, loads and clears an unfinished daily dive", () => {
    const progress = { diveNumber: 2, questionIds: ["quran-surahs"], phase: "reveal" as const, round: 0, phaseEndsAt: null, startedAt: 1, results: [round] };
    saveDailyProgress(progress);
    // Saved before practice dives were kept too: read as a daily dive.
    expect(loadDailyProgress()).toEqual({ ...progress, pendingInput: null, mode: "daily", replayOf: null, unlistedTries: 0 });
    saveDailyProgress({ ...progress, mode: "practice", diveNumber: 0, replayOf: 3, unlistedTries: 2 });
    expect(loadDailyProgress()).toMatchObject({ mode: "practice", diveNumber: 0, replayOf: 3, unlistedTries: 2 });
    // What a reload needs to give its time back, and easy mode, survive the round trip.
    saveDailyProgress({ ...progress, leftAt: 5_000, graceRound: 0, graceUsedMs: 1_200, heldUntil: 9_000, easy: true });
    expect(loadDailyProgress()).toMatchObject({ leftAt: 5_000, heldUntil: 9_000, graceRound: 0, graceUsedMs: 1_200, easy: true });
    saveDailyProgress(null);
    expect(loadDailyProgress()).toBeNull();
    localStorage.setItem("islamic-krillion.daily-progress.v1", JSON.stringify({ ...progress, phase: "finished" }));
    expect(loadDailyProgress()).toBeNull();
  });

  it("falls back to the defaults for missing or damaged settings", () => {
    expect(loadSettings()).toEqual({ sound: true, scanlines: true, arabic: true, language: null, easy: false, counted: true });
    saveSettings({ sound: false, scanlines: true, arabic: false, language: "ar", easy: false, counted: true });
    expect(loadSettings()).toEqual({ sound: false, scanlines: true, arabic: false, language: "ar", easy: false, counted: true });
    saveSettings({ sound: false, scanlines: true, arabic: false, language: "ur", easy: false, counted: true });
    expect(loadSettings().language).toBe("ur");
    // A new player still to be offered easy mode; nobody else has the mark.
    expect(loadSettings().offerEasy).toBeUndefined();
    saveSettings({ ...loadSettings(), offerEasy: true });
    expect(loadSettings().offerEasy).toBe(true);
    localStorage.setItem("islamic-krillion.settings.v1", JSON.stringify({ sound: "loud", language: "fr" }));
    expect(loadSettings()).toEqual({ sound: true, scanlines: true, arabic: true, language: null, easy: false, counted: true });
    // Settings saved before the language choice existed load with no language chosen yet.
    localStorage.setItem("islamic-krillion.settings.v1", JSON.stringify({ sound: false, scanlines: true, arabic: true }));
    expect(loadSettings()).toEqual({ sound: false, scanlines: true, arabic: true, language: null, easy: false, counted: true });
  });
});

describe("answers awaiting review and backups", () => {
  it("queues answers that could not be sent, once each, newest last", () => {
    queueForReview({ questionId: "q1", input: "Warsh", at: 1 });
    queueForReview({ questionId: "q1", input: "Warsh", at: 2 });
    queueForReview({ questionId: "q2", input: "Qalun", at: 3 });
    expect(loadReviewQueue().map((q) => [q.input, q.at])).toEqual([
      ["Warsh", 2],
      ["Qalun", 3],
    ]);
    saveReviewQueue([]);
    expect(loadReviewQueue()).toEqual([]);
  });

  it("exports everything saved and imports it back after the device is cleared", () => {
    recordDive(dive(30));
    saveSettings({ sound: false, scanlines: false, arabic: true, language: "ar", easy: false, counted: true });
    const backup = JSON.parse(JSON.stringify(exportSave(new Date(0))));
    expect(backup).toMatchObject({ game: "ghawwas-al-ilm", version: 1, exportedAt: "1970-01-01T00:00:00.000Z" });
    memory.clear();
    expect(loadHistory()).toEqual([]);
    expect(importSave(backup)).toEqual({ ok: true, dives: 1 });
    expect(loadHistory().map((d) => d.id)).toEqual(["practice-30"]);
    expect(loadSettings().sound).toBe(false);
    expect(loadSettings().language).toBe("ar");
  });

  it("refuses files that are not a backup of this game", () => {
    expect(importSave({ game: "other" })).toMatchObject({ ok: false });
    expect(importSave({ game: "ghawwas-al-ilm", version: 1, data: { "islamic-krillion.dives.v2": [{ id: 1 }] } })).toMatchObject({ ok: false });
    expect(importSave("nonsense")).toMatchObject({ ok: false });
  });
});

describe("the checker's reason in a saved round", () => {
  it("keeps its Arabic and Urdu wording through a reload", () => {
    const check = { verdict: "ai_rejected", reason: "No.", reasonAr: "لا.", reasonUr: "نہیں۔", sources: [], ref: null };
    const round = { questionId: "q", input: "a", outcome: "rejected", points: 0, check };
    expect(savedRound(JSON.parse(JSON.stringify(round)))?.check).toEqual(check);
  });
  it("keeps the Urdu name of an answer the checker accepted", () => {
    const round = { questionId: "q", input: "a", outcome: "accepted", points: 25, grade: "alim", answerId: "arc-1", answerText: "Ostrich", answerTextUr: "شتر مرغ" };
    expect(savedRound(JSON.parse(JSON.stringify(round)))).toMatchObject({ answerText: "Ostrich", answerTextUr: "شتر مرغ" });
  });
});

describe("the questions already asked", () => {
  const finished = (n: number, questionIds: string[]): DiveRecord => ({ id: `practice-${n}`, mode: "practice", diveNumber: null, at: n, points: 5, grades: [], questionIds });

  it("lists each once, longest ago first, with those of dives finished before the list was kept", () => {
    localStorage.clear();
    recordDive(finished(1, ["a", "b"]));
    recordDive(finished(2, ["c", "a"]));
    expect(loadAskedQuestionIds()).toEqual(["b", "c", "a"]);
    markQuestionAsked("d");
    markQuestionAsked("b");
    markQuestionAsked("b");
    expect(loadAskedQuestionIds()).toEqual(["c", "a", "d", "b"]);
  });

  it("is forgotten with the dives, and survives an unreadable list", () => {
    markQuestionAsked("e");
    clearHistory();
    expect(loadAskedQuestionIds()).toEqual([]);
    localStorage.setItem("islamic-krillion.recent-questions.v1", '{"a":1}');
    expect(loadAskedQuestionIds()).toEqual([]);
  });
});
