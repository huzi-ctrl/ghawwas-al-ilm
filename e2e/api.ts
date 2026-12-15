import type { Page, Route } from "@playwright/test";

/** What the page's /api calls get back in a test. */
export interface FakeApi {
  /** Whether /api/health reports an answer checker. */
  checker: boolean;
  /** The reply to POST /api/check, or "offline" to fail the request as if the network dropped. */
  check?: (body: { questionId: string; answer: string }) => unknown | "offline";
  /** Every request the page sent to /api/check and /api/record. */
  sent: { path: string; body: unknown }[];
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Answers the game's API calls in the browser, so tests do not depend on a checker or a database. */
export async function fakeApi(page: Page, options: Partial<Omit<FakeApi, "sent">> = {}): Promise<FakeApi> {
  const api: FakeApi = { checker: false, sent: [], ...options };
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const body = route.request().postDataJSON?.() ?? null;
    if (path === "/api/health") return json(route, { ok: true, checker: api.checker, database: true, review: false });
    if (path === "/api/answers") return json(route, { day: "2026-12-14", questions: {} });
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
