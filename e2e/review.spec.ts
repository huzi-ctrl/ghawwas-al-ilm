import { expect, test, type Page } from "@playwright/test";

const TOKEN = "reviewer-token-0123456789abcdef";
const QUESTION = "hadith-collections";

/** The review page's own API, kept in memory. The question files are the site's real ones. */
async function openReview(page: Page) {
  const levels: { answerId: string; level: number; from: number }[] = [];
  const row = { question_id: QUESTION, aliases: [], sources: [{ title: "A source", url: "https://example.org/" }], times_submitted: 2, updated_at: "2026-12-26", checked_by: "a model", canonical_ar: null, canonical_ur: null };
  const answers = [
    { ...row, id: 1, input: "musnad zzz", canonical: "Musnad Zzz", status: "ai_accepted", level: 5, reason: "A hadith collection." },
    { ...row, id: 2, input: "a cookery book", canonical: null, status: "ai_rejected", level: null, reason: "Not a hadith collection." },
  ];
  const posts: { path: string; body: Record<string, unknown> }[] = [];
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/", "");
    const reply = (body: unknown) => route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      posts.push({ path, body });
      if (path === "admin/answers/1") return reply({ ok: true });
      const q = await (await page.request.get(`/q/${QUESTION}.json`)).json();
      const from = q.answers.find((a: { id: string }) => a.id === body.answerId).level;
      levels.length = 0;
      const change = body.level === from ? null : { answerId: body.answerId, level: body.level, from };
      if (change) levels.push(change);
      return reply({ ok: true, change });
    }
    if (path === "admin/stats") return reply({ archive: { ai_accepted: 1, ai_rejected: 1 }, flagged: {}, checkerUsage: [] });
    if (path === "admin/questions") return reply({ questions: { [QUESTION]: { archive: { ai_accepted: 1, ai_rejected: 1 }, levels } } });
    if (path === `admin/questions/${QUESTION}`) return reply({ id: QUESTION, answers, levels });
    if (path.startsWith("admin/questions/")) return reply({ answers: [], levels: [] });
    if (path === "admin/answers") return reply({ answers, total: 2 });
    return reply({});
  });
  await page.goto("/review/");
  await page.getByLabel("Review password").fill(TOKEN);
  await page.getByRole("button", { name: "Open" }).click();
  return { posts };
}

test("reviewers go through the questions one at a time and change levels", async ({ page }) => {
  const { posts } = await openReview(page);
  await expect(page.locator("#q-place")).toHaveText(/^1 of \d+$/);
  const first = await page.locator(".qhead h2").textContent();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator("#q-place")).toHaveText(/^2 of /);
  await expect(page.locator(".qhead h2")).not.toHaveText(first!);

  // Only the questions the checker has judged answers for.
  await page.getByLabel("Which questions").selectOption("checked");
  await expect(page.locator("#q-place")).toHaveText("1 of 1");
  await expect(page.locator(".qhead h2")).toHaveText("Name a hadith collection");
  await expect(page.locator(".checked")).toContainText("Musnad Zzz (typed: musnad zzz)");
  await expect(page.locator(".checked")).toContainText("Rejected by the checker (1)");

  // An answer on the list: saved, marked as waiting, still there after a reload, and undone.
  const level = page.getByLabel("Level of Sahih al-Bukhari", { exact: true });
  await expect(level).toHaveValue("1");
  await level.selectOption("3");
  await expect(page.getByText("Was 1. Waiting to be added to the game.")).toBeVisible();
  expect(posts.at(-1)).toMatchObject({ path: `admin/questions/${QUESTION}/level`, body: { answerId: "sahih-al-bukhari", level: 3 } });
  await page.reload();
  await expect(level).toHaveValue("3");
  await expect(page.locator("#q-waiting")).toContainText("1 level change saved here,");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(level).toHaveValue("1");
  await expect(page.locator("#q-waiting")).toBeEmpty();

  // An answer the checker accepted: its level counts at once.
  await page.getByLabel("Level of Musnad Zzz").selectOption("6");
  await expect(page.locator("#q-body")).not.toContainText(/\bnull\b/);
  await expect(page.locator("#status")).toContainText("level 6 in the game now");
  expect(posts.at(-1)).toMatchObject({ path: "admin/answers/1", body: { action: "level", level: 6 } });

  // No sideways scrolling on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Players' answers" }).click();
  await expect(page.locator("#view-questions")).toBeHidden();
  await expect(page.locator("#list .entry")).toHaveCount(2);
});
