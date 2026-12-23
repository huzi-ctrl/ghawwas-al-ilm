import { beforeEach, describe, expect, it } from "vitest";
import { countDay, nextCount } from "./dayCount";
import { diveNumberAt } from "./dailyDeal";
import { configureApi } from "./remote";
import { clearHistory, recordDive } from "./storage";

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
      { event: "play", days: 2, first: false },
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

  it("leaves the day uncounted when the site could not be reached", async () => {
    serve(500);
    await countDay("play", 201);
    expect(nextCount("play", 201)).toEqual({ days: 1, first: true });
  });
});
