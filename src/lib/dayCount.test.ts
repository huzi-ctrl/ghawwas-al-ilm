import { beforeEach, describe, expect, it } from "vitest";
import { countDay, countDive, forgetCounts, nextCount } from "./dayCount";
import { diveNumberAt } from "./dailyDeal";
import { configureApi } from "./remote";
import { clearHistory, DAY_COUNT_KEY, DEFAULT_SETTINGS, recordDive, saveSettings } from "./storage";

const memory = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
} as Storage;

let sent: unknown[] = [];
function serve(status = 200) {
  sent = [];
  configureApi({
    fetch: (async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response('{"ok":true}', { status, headers: { "content-type": "application/json" } });
    }) as unknown as typeof fetch,
  });
}
beforeEach(() => memory.clear());

describe("counting this browser's days", () => {
  it("counts each event once a day and says which day of its own it is", async () => {
    serve();
    await countDay("visit", 101);
    await countDay("visit", 101);
    await countDay("play", 101);
    await countDay("play", 105);
    expect(sent).toEqual([
      { event: "visit", days: 1, first: true },
      { event: "play", days: 1, first: true },
      { event: "play", days: 2, first: false, sinceFirst: 4, sinceLast: 4 },
    ]);
    expect(nextCount("play", 105)).toBeNull();
    clearHistory();
    expect(nextCount("play", 105)).toEqual({ days: 1, first: true });
  });

  it("does not take an earlier player for a new one", () => {
    const at = Date.parse("2026-12-18T12:00:00Z");
    for (const [i, t] of [at, at + 60_000, at + 86_400_000].entries()) recordDive({ id: `practice-${i}`, mode: "practice", diveNumber: null, at: t, points: 5, grades: [] });
    expect(nextCount("play", diveNumberAt(at) + 3)).toEqual({ days: 3, first: true });
  });

  it("says how long ago it first and last played", async () => {
    serve();
    for (const day of [301, 302, 306]) await countDay("play", day);
    expect(sent.at(-1)).toEqual({ event: "play", days: 3, first: false, sinceFirst: 5, sinceLast: 4 });
  });

  it("knows the first day of an older tally only when it has a single day", () => {
    memory.set(DAY_COUNT_KEY, JSON.stringify({ play: { last: 10, days: 1 } }));
    expect(nextCount("play", 13)).toEqual({ days: 2, first: false, sinceFirst: 3, sinceLast: 3 });
    memory.set(DAY_COUNT_KEY, JSON.stringify({ play: { last: 10, days: 4 } }));
    expect(nextCount("play", 13)).toEqual({ days: 5, first: false, sinceLast: 3 });
  });

  it("counts a daily dive once as begun and once as finished, and keeps the day tallies", async () => {
    serve();
    await countDay("play", 401);
    await countDive("finish", 401, false); // Never begun here: not counted.
    await countDive("start", 401, false);
    await countDive("start", 401, false);
    await countDive("start", 401, true);
    await countDive("finish", 401, false);
    await countDive("finish", 401, false);
    expect(sent.slice(1)).toEqual([
      { event: "start", dive: 401, easy: false },
      { event: "start", dive: 401, easy: true },
      { event: "finish", dive: 401, easy: false },
    ]);
    expect(nextCount("play", 401)).toBeNull();
  });

  it("sends and keeps nothing once switched off", async () => {
    serve();
    await countDay("play", 501);
    saveSettings({ ...DEFAULT_SETTINGS, counted: false });
    forgetCounts();
    await countDay("visit", 501);
    await countDive("start", 501, false);
    expect(sent).toHaveLength(1);
    expect(memory.has(DAY_COUNT_KEY)).toBe(false);
  });

  it("leaves the day uncounted when the site could not be reached", async () => {
    serve(500);
    await countDay("play", 201);
    expect(nextCount("play", 201)).toEqual({ days: 1, first: true });
  });
});
