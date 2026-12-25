import type { Page, Route } from "@playwright/test";
import schedule from "../src/data/daily-schedule.json";
import { diveDate, nextDiveAt } from "../src/lib/dailyDeal";

/** The tests' server clock: 9 a.m. on 14 December 2026, the day of Dive #1 (as the page's clock). */
export const SERVER_NOW = new Date(2026, 11, 14, 9, 0, 0);

/** What the page's /api calls get back in a test. */
export interface FakeApi {
  /** Whether /api/health reports an answer checker. */
  checker: boolean;
  /** The reply to POST /api/check, or "offline" to fail the request as if the network dropped. */
  check?: (body: { questionId: string; answer: string }) => unknown | "offline";
  /** Today's dive number on the fake server (default 1). */
  today?: number;
  /** Today's questions, in place of the frozen schedule's (to play a chosen question). */
  todayQuestionIds?: string[];
  /** The interface language already chosen (default "en"); null for a first visit, which asks. */
  language?: "en" | "ar" | "ur" | null;
  /** Everyone's totals for the daily dive: [points, plays] pairs (default none). */
  histogram?: [number, number][];
  /** Every request the page sent to /api/check and /api/record. */
  sent: { path: string; body: unknown }[];
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Saves an interface language before the page loads, as if the player had chosen it on an earlier visit. */
export async function presetLanguage(page: Page, language: "en" | "ar" | "ur" | null): Promise<void> {
  if (language === null) return;
  await page.addInitScript((lang) => {
    const key = "islamic-krillion.settings.v1";
    let saved: Record<string, unknown> = {};
    try {
      saved = JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
    } catch {
      saved = {};
    }
    // Only the first load: a test that changes the language and reloads keeps its own choice.
    if (!("language" in saved)) localStorage.setItem(key, JSON.stringify({ ...saved, language: lang }));
  }, language);
}

/** Answers the game's API calls in the browser, so tests do not depend on a checker or a database. */
export async function fakeApi(page: Page, options: Partial<Omit<FakeApi, "sent">> = {}): Promise<FakeApi> {
  const api: FakeApi = { checker: false, sent: [], ...options };
  await presetLanguage(page, options.language === undefined ? "en" : options.language);
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const body = route.request().postDataJSON?.() ?? null;
    if (path === "/api/health") return json(route, { ok: true, checker: api.checker, database: true, review: false });
    if (path === "/api/answers") return json(route, { day: "2026-12-14", questions: {} });
    if (path === "/api/count") {
      api.sent.push({ path, body });
      return json(route, { ok: true });
    }
    if (path === "/api/today") {
      const dive = api.today ?? 1;
      const now = SERVER_NOW.getTime() + (dive - 1) * 86_400_000;
      return json(route, {
        dive,
        date: diveDate(dive),
        questionIds: api.todayQuestionIds ?? schedule.dives[dive - 1],
        nextAt: new Date(nextDiveAt(now)).toISOString(),
        now: new Date(now).toISOString(),
      });
    }
    if (/^\/api\/dives\/\d+\/scores?$/.test(path)) {
      if (route.request().method() === "POST") api.sent.push({ path, body });
      const histogram = api.histogram ?? [];
      return json(route, { dive: api.today ?? 1, plays: histogram.reduce((sum, [, n]) => sum + n, 0), histogram });
    }
    const past = /^\/api\/dives\/(\d+)$/.exec(path);
    if (past) {
      const n = Number(past[1]);
      if (n < 1 || n > (api.today ?? 1)) return json(route, { error: "not_found" }, 404);
      return json(route, { dive: n, date: diveDate(n), questionIds: schedule.dives[n - 1] });
    }
    if (path === "/api/record") {
      api.sent.push({ path, body });
      return json(route, { ok: true, counted: 0 });
    }
    if (path === "/api/check") {
      api.sent.push({ path, body });
      const reply = api.check?.(body);
      if (reply === "offline" || reply === undefined) return route.abort("internetdisconnected");
      return json(route, reply);
    }
    return json(route, { error: "not_found" }, 404);
  });
  return api;
}
