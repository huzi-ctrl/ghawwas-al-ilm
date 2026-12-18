import { expect, test, type Page } from "@playwright/test";
import bank from "../src/data/questions.json";
import { DIVE_INTRO_MS } from "../src/config/rules";
import { gradePoints } from "../src/lib/grades";
import type { Question } from "../src/lib/questions";
import { validateAnswer } from "../src/lib/validation";
import { fakeApi, SERVER_NOW } from "./api";
import schedule from "../src/data/daily-schedule.json";

const QUESTIONS = bank.questions as unknown as Question[];

/** 9 a.m. on 14 December 2026, the day of Dive #1. */
const DIVE_ONE = new Date(2026, 11, 14, 9, 0, 0);

async function currentQuestion(page: Page): Promise<Question> {
  const prompt = (await page.locator("#question-prompt").textContent())?.trim();
  const question = QUESTIONS.find((q) => q.prompt === prompt);
  if (!question) throw new Error(`Unknown prompt on screen: ${prompt}`);
  return question;
}

/** An answer of the given familiarity level (1 = best known … 5 = rarest), with the points the game should give it. */
function answerOfLevel(question: Question, level: number) {
  const answer = question.answers.find((a) => a.level === level) ?? question.answers[0];
  const verdict = validateAnswer(question, answer.text);
  if (verdict.status !== "accepted") throw new Error(`${answer.text} is not accepted for ${question.id}`);
  return { text: answer.text, textAr: answer.textAr, grade: verdict.grade, points: verdict.points };
}

/** Starts a dive and waits out its opening scene, until the first question shows. */
async function begin(page: Page, button: RegExp | string = /Begin descent/) {
  await page.getByRole("button", { name: button }).click();
  await page.clock.runFor(DIVE_INTRO_MS);
  await expect(page.locator("#question-prompt")).toBeVisible();
}

/** Moves past the 3-second read, into the answer window. */
async function openAnswers(page: Page) {
  await page.clock.runFor(3_100);
  await expect(page.locator("#answer-input")).toBeEnabled();
}

async function submit(page: Page, text: string) {
  await page.locator("#answer-input").fill(text);
  await page.getByRole("button", { name: "Answer", exact: true }).click();
}

/** "Dive on" takes a press only after a short guard (a second Enter must not skip the verdict). */
async function next(page: Page) {
  const button = page.locator(".reveal-next");
  if ((await button.getAttribute("aria-disabled")) === "true") await page.clock.runFor(1_300).catch(() => undefined);
  await expect(button).toHaveAttribute("aria-disabled", "false");
  await button.click();
}

/** Answers every remaining question with a well-known answer and surfaces. */
async function finishDive(page: Page) {
  for (;;) {
    const question = await currentQuestion(page);
    await openAnswers(page);
    await submit(page, answerOfLevel(question, 1).text);
    const last = (await page.locator(".reveal-next").textContent())?.includes("Surface");
    await next(page);
    if (last) break;
  }
  await expect(page.getByRole("heading", { name: "Diving report" })).toBeVisible();
}

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "page wider than the screen").toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: DIVE_ONE });
});

/** Opens the site with the API faked; time stands still until a test moves it. */
async function open(page: Page, api: Parameters<typeof fakeApi>[1] = {}) {
  const fake = await fakeApi(page, api);
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await expect(page.getByRole("button", { name: /Begin descent/ })).toBeVisible();
  return fake;
}

test("plays today's dive from the boat to the diving report", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ghawwas al-Ilm");
  await expect(page).toHaveTitle(/Ghawwas al-Ilm/);
  await expect(page.getByRole("heading", { name: "Dive #1" })).toBeVisible();
  await noSidewaysScroll(page);
  await page.getByRole("button", { name: /Begin descent/ }).click();

  // The dive opens aboard the dhow; the diver goes over the side before the first question shows.
  await expect(page.locator(".topbar-label")).toHaveText("Dive #1");
  await expect(page.locator(".dive-intro")).toHaveText("Aboard the dhow");
  await expect(page.locator("#question-prompt")).toHaveCount(0);
  await expect(page.locator(".world")).toHaveAttribute("data-view", "boat");
  await page.clock.runFor(DIVE_INTRO_MS / 2 + 50);
  await expect(page.locator(".dive-intro")).toHaveText("Over the side!");
  await expect(page.locator(".world")).toHaveAttribute("data-view", "dive");
  await page.clock.runFor(DIVE_INTRO_MS / 2);
  await expect(page.locator("#question-prompt")).toBeVisible();
  await expect(page.locator(".divelog-tip")).toBeVisible();
  await expect(page.getByTestId("depth")).toHaveText("0 m");

  let points = 0;
  const seen = new Set<string>();
  for (let round = 1; round <= 7; round++) {
    await expect(page.locator(".qcard-count")).toHaveText(`${round}/7`);
    const question = await currentQuestion(page);
    seen.add(question.category);
    await openAnswers(page);
    const reveal = page.locator(".reveal");

    if (round === 1) {
      // The rarest kind of answer: Shaykh al-Islam, 100 points, 1,000 m down, into the Pearl Banks.
      const rare = answerOfLevel(question, 5);
      await submit(page, rare.text);
      await expect(reveal).toHaveAttribute("data-grade", rare.grade);
      await expect(reveal.locator(".reveal-points")).toHaveText(`+${rare.points}`);
      points += rare.points;
      await page.clock.runFor(2_000);
      await expect(page.getByTestId("depth")).toHaveText(`${(points * 10).toLocaleString("en-GB")} m`);
      if (points >= 60 && points < 150) await expect(page.locator(".stage-banner")).toContainText("The Pearl Banks");
    } else if (round === 2) {
      // Arabic script is accepted.
      const answer = question.answers.find((a) => a.textAr) ?? question.answers[0];
      await submit(page, answer.textAr ?? answer.text);
      await expect(reveal).toHaveAttribute("data-outcome", "accepted");
      const verdict = validateAnswer(question, answer.textAr ?? answer.text);
      points += verdict.status === "accepted" ? verdict.points : 0;
    } else if (round === 3) {
      // Not on the list and no checker on this site: kept for review, never counted as wrong.
      await submit(page, "Zzyzx Qwerty");
      await expect(page.locator(".answer-notice")).toContainText("isn’t on our list yet");
      await page.getByRole("button", { name: "Keep this answer" }).click();
      await expect(reveal).toHaveAttribute("data-outcome", "pending");
      await expect(reveal.locator(".reveal-grade")).toHaveText("Awaiting review");
      await expect(reveal.locator(".reveal-points")).toHaveText("+0");
    } else if (round === 4) {
      await page.getByRole("button", { name: "Skip" }).click();
      await expect(reveal).toHaveAttribute("data-outcome", "skipped");
    } else if (round === 5) {
      // Let the 25 seconds of breath run out.
      await page.clock.runFor(25_100);
      await expect(reveal).toHaveAttribute("data-outcome", "timeout");
      await expect(reveal.locator(".reveal-grade")).toHaveText("Out of breath");
    } else {
      const common = answerOfLevel(question, 1);
      await submit(page, common.text);
      await expect(reveal).toHaveAttribute("data-grade", common.grade);
      points += common.points;
    }
    await page.clock.runFor(2_000);
    await expect(page.getByTestId("points")).toHaveText(String(points));
    await noSidewaysScroll(page);
    await expect(page.locator(".reveal-next")).toHaveText(round === 7 ? "Surface with your pearl" : "Dive on");
    await next(page);
  }

  // Seven questions from seven different categories.
  expect(seen.size).toBe(7);

  // The report: one pearl for the dive, the scholarly rank, the grades, and every answer.
  await expect(page.getByRole("heading", { name: "Diving report" })).toBeVisible();
  await expect(page.locator(".pearl-hero")).toBeVisible();
  await expect(page.locator("#pearl-name")).not.toBeEmpty();
  await expect(page.locator(".pearl-scale li[data-current]")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Your scholarly rank" })).toBeVisible();
  await expect(page.locator(".report-score .report-rank")).toBeVisible();
  await expect(page.locator(".report-score")).toContainText(/averaged grade \d\.\d of 6/);
  await expect(page.locator(".log-row")).toHaveCount(7);
  await expect(page.locator(".log-row[data-outcome='pending']")).toHaveCount(1);
  await expect(page.locator(".log-row[data-outcome='skipped']")).toHaveCount(1);
  await expect(page.locator(".log-row[data-outcome='timeout']")).toHaveCount(1);
  await expect(page.getByText("Your first dive on this device.")).toBeVisible();
  await expect(page.getByText(/Dive #2 opens in \d\d:\d\d:\d\d/)).toBeVisible();
  await noSidewaysScroll(page);

  // Back to the boat: today's dive can't be played again, but its report can be read.
  await page.getByRole("button", { name: "Back to the boat" }).first().click();
  await expect(page.getByText(/Done: you reached/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Begin descent/ })).toHaveCount(0);
  await expect(page.getByText("Streak: 1 day")).toBeVisible();
  await page.getByRole("button", { name: "Today’s diving report" }).click();
  await expect(page.getByRole("heading", { name: "Diving report" })).toBeVisible();
});

test("gives three seconds to read, then 25 seconds of breath", async ({ page }) => {
  await open(page);
  await begin(page);
  await expect(page.locator("#answer-input")).toBeDisabled();
  await expect(page.locator(".readout")).toContainText("3 seconds");

  await openAnswers(page);
  await expect(page.getByRole("timer")).toHaveText("25s");
  await expect(page.locator(".breath-seg[data-lit]")).toHaveCount(25);

  await page.clock.runFor(20_000);
  await expect(page.getByRole("timer")).toHaveText("5s");
  await expect(page.locator(".breath")).toHaveAttribute("data-low", "true");
});

test("explains a near miss instead of just rejecting it", async ({ page }) => {
  await open(page);
  await begin(page);
  for (let round = 1; round <= 7; round++) {
    const question = await currentQuestion(page);
    await openAnswers(page);
    const near = question.nearMisses[0];
    if (near) {
      // A wrong answer says why and leaves the breath to try again; moving on keeps the explanation.
      await submit(page, near.text);
      await expect(page.locator(".answer-wrong")).toContainText(near.note);
      await expect(page.locator("#answer-input")).toBeEnabled();
      await page.getByRole("button", { name: "Skip" }).click();
      await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "rejected");
      await expect(page.locator(".reveal-nearmiss")).toHaveText(near.note);
      return;
    }
    await submit(page, answerOfLevel(question, 1).text);
    await next(page);
  }
  throw new Error("Dive #1 has no question with a near miss");
});

test("checks an answer that is not on the list with the answer checker", async ({ page }) => {
  const api = await open(page, {
    checker: true,
    check: ({ questionId, answer }) => ({
      status: "accepted",
      verdict: "ai_accepted",
      answer: {
        id: "arc-41",
        text: answer,
        textAr: null,
        aliases: [],
        level: 5,
        status: "ai_accepted",
        reason: `Accepted for ${questionId} by the test checker.`,
        sources: [{ title: "A test source", url: "https://example.org/source" }],
      },
    }),
  });
  await begin(page);
  await openAnswers(page);
  await submit(page, "Zzyzx Qwerty");
  const reveal = page.locator(".reveal");
  await expect(reveal).toHaveAttribute("data-outcome", "accepted");
  await expect(reveal.locator(".reveal-check")).toContainText("Checked automatically by the AI answer checker. A person will still review it.");
  await expect(reveal.getByRole("link", { name: "A test source" })).toHaveAttribute("href", "https://example.org/source");
  expect(api.sent.filter((r) => r.path === "/api/check")).toHaveLength(1);
});

test("shows the checker's reason when it rules an answer out", async ({ page }) => {
  await open(page, {
    checker: true,
    check: () => ({ status: "rejected", verdict: "ai_rejected", reason: "A novel, not a book of fiqh.", sources: [] }),
  });
  await begin(page);
  await openAnswers(page);
  await submit(page, "Zzyzx Qwerty");
  await expect(page.locator(".answer-wrong")).toContainText("A novel, not a book of fiqh.");
  await page.getByRole("button", { name: "Skip" }).click();
  const reveal = page.locator(".reveal");
  await expect(reveal).toHaveAttribute("data-outcome", "rejected");
  await expect(reveal.locator(".reveal-check")).toContainText("A person will review it, so this may change.");
  await expect(reveal.locator(".reveal-check")).toContainText("A novel, not a book of fiqh.");
});

test("keeps an answer for review when the checker cannot be reached", async ({ page }) => {
  await open(page, { checker: true, check: () => "offline" });
  await begin(page);
  await openAnswers(page);
  await submit(page, "Zzyzx Qwerty");
  await expect(page.locator(".answer-notice")).toContainText("could not be reached");
  await page.getByRole("button", { name: "Keep this answer" }).click();
  await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "pending");
  // Queued in this browser, to send when the connection is back.
  const queued = await page.evaluate(() => localStorage.getItem("islamic-krillion.review-queue.v1"));
  expect(queued).toContain("Zzyzx Qwerty");
});

test("resumes today's dive after a reload", async ({ page }) => {
  await open(page);
  await begin(page);
  const first = await currentQuestion(page);
  await openAnswers(page);
  await submit(page, answerOfLevel(first, 1).text);
  await next(page);
  await expect(page.locator(".qcard-count")).toHaveText("2/7");
  const second = await currentQuestion(page);

  await page.reload();
  await expect(page.locator(".qcard-count")).toHaveText("2/7");
  expect((await currentQuestion(page)).id).toBe(second.id);
  await expect(page.locator(".hud-pip[data-status='scored']")).toHaveCount(1);

  // The back button asks first while the breath runs; staying keeps the dive as it was.
  await page.goBack();
  await expect(page.getByRole("dialog", { name: "Leave the dive?" })).toBeVisible();
  await page.getByRole("button", { name: "Stay and dive" }).click();
  await expect(page.locator(".qcard-count")).toHaveText("2/7");
  // Leaving skips that question and returns to the boat, where the dive can be continued.
  await page.goBack();
  await page.getByRole("button", { name: "Skip it and leave" }).click();
  await expect(page.getByRole("button", { name: /Continue today/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Practice dive" })).toBeDisabled();
});

test("keeps practice dives apart from today's dive", async ({ page }) => {
  await open(page);
  await begin(page, "Practice dive");
  await expect(page.locator(".topbar-label")).toHaveText("Practice dive");
  await finishDive(page);
  await expect(page.locator(".res-sub")).toContainText("Practice dive");

  await page.getByRole("button", { name: "Back to the boat" }).first().click();
  await expect(page.getByRole("button", { name: /Begin descent/ })).toBeEnabled();
  await expect(page.getByText(/Streak/)).toHaveCount(0);
});

test("menu and settings work", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: "How to play" }).click();
  await expect(page.getByRole("dialog", { name: "How to play" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Sound, screen lines and Arabic prompts switch off.
  const sound = page.getByRole("button", { name: "Sound effects" });
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");

  await expect(page.locator(".crt")).toHaveCount(1);
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("switch", { name: "Screen lines" }).click();
  await expect(page.locator(".crt")).toHaveCount(0);
  await settings.getByRole("switch", { name: "Arabic prompts" }).click();
  await settings.getByRole("button", { name: "Close" }).click();

  await begin(page);
  await expect(page.locator(".qcard-prompt-ar")).toHaveCount(0);

  // Settings survive a reload.
  await page.reload();
  await expect(page.getByRole("button", { name: "Sound effects" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".crt")).toHaveCount(0);
});

test("downloads a backup, and forgets saved dives on request", async ({ page }) => {
  await open(page);
  await begin(page);
  await finishDive(page);
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings.getByText("1 dive saved in this browser.", { exact: false })).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent("download"), settings.getByRole("button", { name: "Download backup" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^ghawwas-al-ilm-backup-\d{4}-\d{2}-\d{2}\.json$/);

  await settings.getByRole("button", { name: "Delete my dives" }).click();
  await settings.getByRole("button", { name: "Delete my dives" }).click();
  await expect(settings.getByText("Nothing saved yet.", { exact: false })).toBeVisible();
});

test("on a phone with the keyboard open, the question, answer box and buttons stay in view", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone layout only");
  await open(page);
  await begin(page);
  await openAnswers(page);
  // An on-screen keyboard leaves about half of the screen.
  await page.setViewportSize({ width: 412, height: 430 });
  await page.locator("#answer-input").focus();
  await expect(page.locator(".dive")).toHaveAttribute("data-compact", "true");
  for (const target of [page.locator("#question-prompt"), page.locator("#answer-input"), page.getByRole("button", { name: "Answer", exact: true })]) {
    const box = await target.boundingBox();
    expect(box, "on screen").not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(430);
  }
});

test("serves the site with its security headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("script-src 'self'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  const html = await response.text();
  expect(html).not.toMatch(/<script>(?!\s*<\/script>)/);
  expect(html).not.toMatch(/sk-ant-|ANTHROPIC_API_KEY/);
});

test("practises one subject at a time", async ({ page }) => {
  await open(page);
  await page.getByLabel("Subject").selectOption("fiqh");
  await begin(page, "Practice dive");
  for (;;) {
    const question = await currentQuestion(page);
    expect(question.category).toBe("fiqh");
    await openAnswers(page);
    await submit(page, answerOfLevel(question, 1).text);
    const last = (await page.locator(".reveal-next").textContent())?.includes("Surface");
    await next(page);
    if (last) break;
  }
  await expect(page.getByRole("heading", { name: "Diving report" })).toBeVisible();
});

test("takes a friend's challenge from a link and compares the scores", async ({ page }) => {
  const ids = QUESTIONS.filter((q) => !q.retired)
    .slice(0, 7)
    .map((q) => q.id);
  await fakeApi(page);
  await page.goto(`/#challenge=${ids.join(".")}&score=5`);
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await expect(page.getByRole("heading", { name: "A friend challenged you" })).toBeVisible();
  // The address is tidied, so a reload does not offer the challenge again.
  await expect(page).not.toHaveURL(/challenge/);
  await page.getByRole("button", { name: "Take the challenge" }).click();
  await page.clock.runFor(DIVE_INTRO_MS);
  expect((await currentQuestion(page)).id).toBe(ids[0]);
  await finishDive(page);
  await expect(page.getByText("Your challenger scored 5 points. You went deeper.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy challenge link" })).toBeVisible();
});

test("explains what is kept and sent", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
  await expect(page.getByText(/no accounts, no advertising and no tracking/)).toBeVisible();
});

test("asks 'Did you mean …?' for a misspelt name, and counts it on yes", async ({ page }) => {
  await fakeApi(page);
  await page.goto("/#challenge=sahabah-named-abdullah&score=0");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await page.getByRole("button", { name: "Take the challenge" }).click();
  await page.clock.runFor(DIVE_INTRO_MS);
  expect((await currentQuestion(page)).id).toBe("sahabah-named-abdullah");
  await openAnswers(page);
  await submit(page, "Abdullah Masood");
  await expect(page.locator(".answer-suggest")).toContainText("Did you mean 'Abdullah ibn Mas'ud?");
  await page.getByRole("button", { name: "Yes, that one" }).click();
  await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "accepted");
  await expect(page.locator(".reveal")).toContainText("Abdullah Masood");
  await expect(page.locator(".reveal")).toContainText("and said you meant this.");
});

test("compares a finished daily dive with everyone, and counts it once", async ({ page }) => {
  const api = await open(page);
  await begin(page);
  await finishDive(page);
  await expect(page.getByRole("heading", { name: "Everyone on Dive #1" })).toBeVisible();
  await expect(page.locator(".chart-caption").first()).toContainText(/Deeper than \d+% of divers today|Not deeper than other divers today yet/);
  await expect(page.locator(".chart-basis")).toContainText("Estimated from this dive's questions");
  await expect.poll(() => api.sent.filter((s) => s.path === "/api/dives/1/score").length).toBe(1);
  await page.reload();
  await page.clock.runFor(1_000);
  expect(api.sent.filter((s) => s.path === "/api/dives/1/score")).toHaveLength(1);
});

test("replays a past daily dive from the archive, without touching the streak", async ({ page }) => {
  const dayThree = SERVER_NOW.getTime() + 2 * 86_400_000; // the day of Dive #3
  await page.clock.setSystemTime(new Date(dayThree));
  await fakeApi(page, { today: 3 });
  await page.goto("/");
  await page.clock.pauseAt(new Date(dayThree + 2_000));
  await expect(page.getByRole("heading", { name: "Past dives" })).toBeVisible();
  const items = page.locator(".archive-item .archive-number");
  await expect(items).toHaveText(["Dive #2", "Dive #1"]);
  await page.locator(".archive-item", { hasText: "Dive #2" }).click();
  // The replay starts once the past dive has been fetched; only then does its intro run.
  await expect(page.locator(".topbar-label")).toHaveText("Dive #2 replay");
  await page.clock.runFor(DIVE_INTRO_MS);
  await expect(page.locator(".topbar-label")).toHaveText("Dive #2 replay");
  expect((await currentQuestion(page)).id).toBe(schedule.dives[1][0]);
});

// ── Wrong answers keep the question open; small iPhones keep the Arabic question ──

/** A Companion called 'Abdullah first, so a test can give the known wrong answer 'Abdullah ibn Ubayy. */
const ABDULLAH = ["sahabah-named-abdullah", ...QUESTIONS.filter((q) => q.id !== "sahabah-named-abdullah" && !(q as { retired?: boolean }).retired).slice(0, 6).map((q) => q.id)];

test("five wrong answers in a row each get their reason, the box stays usable, the breath is unchanged, and a right answer then scores", async ({ page }) => {
  await open(page, { todayQuestionIds: ABDULLAH });
  await begin(page);
  await openAnswers(page);
  const question = await currentQuestion(page);
  expect(question.id).toBe("sahabah-named-abdullah");
  const tries = ["Abdullah Ibn Ubayy", "Ibn Salul", "Ibn Ubayy", "Abdullah ibn Ubayy ibn Salul", "Abdullah Ibn Ubayy"];
  const breathBefore = Number((await page.getByRole("timer").textContent())?.replace(/\D/g, ""));
  for (const typed of tries) {
    await submit(page, typed);
    await expect(page.locator(".answer-wrong")).toContainText("hypocrites");
    await expect(page.locator(".reveal")).toHaveCount(0);
    await expect(page.locator("#answer-input")).toBeEnabled();
  }
  // No time was taken away or added: the breath shows what the clock says.
  expect(Number((await page.getByRole("timer").textContent())?.replace(/\D/g, ""))).toBe(breathBefore);
  await page.clock.runFor(5_000);
  expect(Number((await page.getByRole("timer").textContent())?.replace(/\D/g, ""))).toBe(breathBefore - 5);
  const right = answerOfLevel(question, 1);
  await submit(page, right.text);
  await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "accepted");
});

test("after wrong answers, the question still ends when the breath runs out, with the reason and the Arabic question", async ({ page }) => {
  await open(page, { todayQuestionIds: ABDULLAH });
  await begin(page);
  await openAnswers(page);
  await submit(page, "Abdullah Ibn Ubayy");
  await submit(page, "Ibn Salul");
  await submit(page, "Abdullah Ibn Ubayy");
  await expect(page.locator(".reveal")).toHaveCount(0);
  await page.clock.runFor(26_000);
  await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "rejected");
  await expect(page.locator(".reveal-nearmiss")).toContainText("hypocrites");
  await expect(page.locator(".qcard-prompt-ar")).toBeVisible();
});

test("on a small iPhone (no keyboard open), the menu, the header and the Arabic question all stay", async ({ page }) => {
  // An iPhone SE in Safari shows about 375 × 553: shorter than the old "keyboard open" mark of 560.
  await page.setViewportSize({ width: 375, height: 553 });
  await open(page);
  await begin(page);
  await openAnswers(page);
  await page.locator("#answer-input").focus();
  await page.clock.runFor(1_000);
  await expect(page.locator(".dive")).not.toHaveAttribute("data-compact", "true");
  await expect(page.locator(".topbar")).toBeVisible();
  const question = await currentQuestion(page);
  if (question.promptAr) await expect(page.locator(".qcard-prompt-ar")).toBeVisible();
});

test("on a small iPhone with the keyboard open, the English and Arabic question and the answer box are on screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await open(page);
  await begin(page);
  await openAnswers(page);
  const question = await currentQuestion(page);
  await page.locator("#answer-input").focus();
  // The keyboard leaves about 300 px of an iPhone SE's screen.
  await page.setViewportSize({ width: 375, height: 300 });
  await expect(page.locator(".dive")).toHaveAttribute("data-compact", "true");
  const targets = [page.locator("#question-prompt"), page.locator("#answer-input")];
  if (question.promptAr) targets.push(page.locator(".qcard-prompt-ar"));
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(box, "on screen").not.toBeNull();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(300);
  }
  if (question.promptAr) {
    const size = await page.locator(".qcard-prompt-ar").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size, "Arabic kept readable").toBeGreaterThanOrEqual(16);
  }
});

test("keeps the Arabic question on the reveal on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await open(page);
  await begin(page);
  await openAnswers(page);
  const question = await currentQuestion(page);
  await submit(page, answerOfLevel(question, 1).text);
  await expect(page.locator(".reveal")).toBeVisible();
  if (question.promptAr) await expect(page.locator(".qcard-prompt-ar")).toBeVisible();
});
