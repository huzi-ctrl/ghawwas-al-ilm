import { beforeEach, describe, expect, it } from "vitest";
import {
  creditDive,
  EMPTY_PROGRESS,
  isProgress,
  localDateKey,
  nextRank,
  PRACTICE_DAILY_CAP,
  progressFromHistory,
  RANKS,
  rankFor,
  standing,
  type DiveForProgress,
} from "./progression";

const DAY = 86_400_000;
const NOON = new Date(2026, 11, 14, 12).getTime();
const daily = (n: number, points: number): DiveForProgress => ({ id: `daily-${n}`, mode: "daily", points, at: NOON + (n - 1) * DAY });
const practice = (id: string, points: number, at = NOON): DiveForProgress => ({ id: `practice-${id}`, mode: "practice", points, at });

describe("the six ranks", () => {
  it("are exactly these titles, in this order, starting at Layman", () => {
    expect(RANKS.map((r) => r.label)).toEqual(["Layman", "Student of Knowledge", "Scholar", "Mufti", "Grand Mufti", "Shaykh al-Islam"]);
    expect(RANKS.map((r) => r.title)).toEqual(["العامّي", "طالب العلم", "العالم", "المفتي", "المفتي العام", "شيخ الإسلام"]);
    expect(RANKS[0].threshold).toBe(0);
    expect(rankFor(0).label).toBe("Layman");
    expect(rankFor(300).label).toBe("Student of Knowledge");
  });

  it("get substantially harder: each step needs more than twice the previous one", () => {
    const steps = RANKS.slice(1).map((r, i) => r.threshold - RANKS[i].threshold);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(2 * steps[i - 1]);
  });

  it("change exactly at each threshold", () => {
    for (let i = 1; i < RANKS.length; i++) {
      expect(rankFor(RANKS[i].threshold - 1).id).toBe(RANKS[i - 1].id);
      expect(rankFor(RANKS[i].threshold).id).toBe(RANKS[i].id);
    }
    expect(nextRank(RANKS[5].threshold)).toBeNull();
  });

  it("report the way to the next rank", () => {
    expect(standing(150)).toMatchObject({ rank: { id: "layman" }, next: { id: "talib" }, into: 150, span: 300, fraction: 0.5 });
    expect(standing(900)).toMatchObject({ rank: { id: "talib" }, next: { id: "alim" }, into: 600, span: 1200, fraction: 0.5 });
    expect(standing(1_000_000)).toMatchObject({ rank: { id: "shaykhAlIslam" }, next: null, fraction: 1 });
  });

  it("make شيخ الإسلام a long-term achievement even for a perfect player", () => {
    // Perfect play every day: 700 from the daily dive plus the full practice allowance.
    const days = Math.ceil(RANKS[5].threshold / (700 + PRACTICE_DAILY_CAP));
    expect(days).toBeGreaterThanOrEqual(80);
  });
});

describe("earning progress", () => {
  it("counts a daily dive in full and only once", () => {
    const first = creditDive(EMPTY_PROGRESS, daily(1, 445));
    expect(first.gained).toBe(445);
    const again = creditDive(first.progress, daily(1, 445));
    expect(again.gained).toBe(0);
    expect(again.progress.points).toBe(445);
  });

  it("counts practice at half, up to the daily cap, so repeated practice cannot be farmed", () => {
    let p = EMPTY_PROGRESS;
    const gains: number[] = [];
    for (let i = 0; i < 10; i++) {
      const r = creditDive(p, practice(String(i), 700, NOON + i * 60_000));
      gains.push(r.gained);
      p = r.progress;
    }
    expect(gains.slice(0, 2)).toEqual([150, 0]);
    expect(p.points).toBe(PRACTICE_DAILY_CAP);
    // A new day brings a new allowance; a daily dive is never capped.
    expect(creditDive(p, practice("next-day", 100, NOON + DAY)).gained).toBe(50);
    expect(creditDive(p, daily(2, 700)).gained).toBe(700);
  });

  it("would take years to reach the top rank by practice alone", () => {
    expect(RANKS[5].threshold / PRACTICE_DAILY_CAP).toBeGreaterThan(365);
  });

  it("uses the local calendar date for the practice allowance", () => {
    expect(localDateKey(new Date(2026, 11, 14, 23, 59).getTime())).toBe("2026-12-14");
    expect(localDateKey(new Date(2026, 11, 15, 0, 1).getTime())).toBe("2026-12-15");
  });

  it("rebuilds the same progress from saved dives in any order", () => {
    const dives = [daily(1, 300), practice("a", 200), practice("b", 260), daily(2, 500)];
    const forward = progressFromHistory(dives);
    expect(progressFromHistory([...dives].reverse())).toEqual(forward);
    expect(forward.points).toBe(300 + 100 + 50 + 500);
  });

  it("recognises a valid saved record", () => {
    expect(isProgress(EMPTY_PROGRESS)).toBe(true);
    expect(isProgress({ version: 1, points: -5, counted: [], practiceDays: {} })).toBe(false);
    expect(isProgress({ points: 10 })).toBe(false);
  });
});

describe("saved progress", () => {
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
  beforeEach(() => memory.clear());

  it("starts players who already have dives from those dives, then keeps its own record", async () => {
    const { loadRankProgress, saveRankProgress, recordDive, clearHistory } = await import("./storage");
    recordDive({ id: "daily-1", mode: "daily", diveNumber: 1, at: NOON, points: 400, grades: [] });
    recordDive({ id: "practice-9", mode: "practice", diveNumber: null, at: NOON + 1000, points: 120, grades: [] });
    expect(loadRankProgress().points).toBe(460);

    // Survives a reload, and does not shrink when the history is trimmed later.
    const credited = creditDive(loadRankProgress(), daily(2, 300)).progress;
    saveRankProgress(credited);
    localStorage.setItem("islamic-krillion.dives.v2", "[]");
    expect(loadRankProgress().points).toBe(760);

    clearHistory();
    expect(loadRankProgress().points).toBe(0);
  });
});
