import { expect, test, type Page } from "@playwright/test";
import bank from "../src/data/questions.json";
import urdu from "../src/data/questions.ur.json";
import { DIVE_INTRO_MS } from "../src/config/rules";
import { gradePoints } from "../src/lib/grades";
import type { Question } from "../src/lib/questions";
import type { UrduBank } from "../src/lib/urdu";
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
  // A title that several books share is not accepted without its author.
  const sure = question.answers.filter((a) => validateAnswer(question, a.text).status === "accepted");
  const answer = sure.find((a) => a.level === level) ?? sure[0];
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
async function open(page: Page, api: Parameters<typeof fakeApi>[1] = {}, button: RegExp = /Begin descent/) {
  const fake = await fakeApi(page, api);
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await expect(page.getByRole("button", { name: button })).toBeVisible();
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
  await expect(reveal.locator(".reveal-check")).toContainText("Checked automatically by the AI answer checker.");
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
  await expect(reveal.locator(".reveal-check")).toContainText("Ruled out by the automatic checker (AI).");
  await expect(reveal.locator(".reveal-check")).toContainText("A novel, not a book of fiqh.");
});

test("shows the checker's reason in Arabic to a player who chose Arabic", async ({ page }) => {
  await open(page, {
    language: "ar",
    checker: true,
    check: (b) =>
      b.answer === "Zzyzx Qwerty"
        ? { status: "rejected", verdict: "ai_rejected", reason: "A novel, not a book of fiqh.", reasonAr: "هذه رواية، وليست كتابًا في الفقه.", sources: [] }
        : { status: "rejected", verdict: "ai_rejected", reason: "An older reason with no Arabic.", sources: [] },
  }, /ابدأ الغوص/);
  await begin(page, /ابدأ الغوص/);
  await openAnswers(page);
  const send = async (text: string) => {
    await page.locator("#answer-input").fill(text);
    await page.getByRole("button", { name: "أجب", exact: true }).click();
  };
  await send("Zzyzx Qwerty");
  await expect(page.locator(".answer-wrong")).toContainText("هذه رواية، وليست كتابًا في الفقه.");
  await expect(page.locator(".answer-wrong")).not.toContainText("A novel");
  // A reason the checker gave only in English is replaced by a general Arabic line.
  await page.clock.runFor(6_000);
  await send("Qwerty Zzyzx");
  await expect(page.locator(".answer-wrong")).toContainText("ليست إجابة صحيحة لهذا السؤال.");
  await expect(page.locator(".answer-wrong")).not.toContainText("older reason");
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
  // The questions shown are remembered, so the next practice dive asks others.
  const asked = await page.evaluate(() => JSON.parse(localStorage.getItem("islamic-krillion.recent-questions.v1") ?? "[]") as string[]);
  expect(asked).toHaveLength(7);

  await page.getByRole("button", { name: "Back to the boat" }).first().click();
  await expect(page.getByRole("button", { name: /Begin descent/ })).toBeEnabled();
  await expect(page.getByText(/Streak/)).toHaveCount(0);

  await begin(page, "Practice dive");
  expect(asked).not.toContain((await currentQuestion(page)).id);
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

test("counts a visit and the day's first dive once each, reloads included", async ({ page }) => {
  const api = await fakeApi(page);
  await page.goto("/");
  const counts = () => api.sent.filter((s) => s.path === "/api/count").map((s) => s.body);
  const visit = { event: "visit", days: 1, first: true };
  await expect.poll(counts).toEqual([visit]);
  await begin(page);
  await expect.poll(() => counts().length).toBe(3);
  expect(counts()).toEqual(expect.arrayContaining([visit, { event: "play", days: 1, first: true }, { event: "start", dive: 1, easy: false }]));
  await page.reload();
  await expect(page.locator("#question-prompt")).toBeVisible();
  expect(counts()).toHaveLength(3);
});

test("counts a daily dive begun and finished once each, and nothing once counting is switched off", async ({ page }) => {
  const api = await open(page);
  const dives = () => api.sent.filter((s) => s.path === "/api/count" && "dive" in (s.body as object)).map((s) => s.body);
  await begin(page);
  await finishDive(page);
  await expect.poll(dives).toEqual([
    { event: "start", dive: 1, easy: false },
    { event: "finish", dive: 1, easy: false },
  ]);
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Privacy" }).click();
  await page.getByRole("switch", { name: "Count my visits" }).click();
  expect(await page.evaluate(() => localStorage.getItem("ghawwas.days.v1"))).toBeNull();
  const before = api.sent.filter((s) => s.path === "/api/count").length;
  await page.reload();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  await page.clock.runFor(2_000);
  expect(api.sent.filter((s) => s.path === "/api/count")).toHaveLength(before);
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

test("shows your place among everyone once enough have dived, and offers a friends' group", async ({ page }) => {
  // 40 divers scored nothing and one reached the bottom; this player's dive is not counted yet.
  await open(page, { histogram: [[0, 40], [700, 1]] });
  await begin(page);
  await finishDive(page);
  await expect(page.locator(".chart-place")).toHaveText("You’re #2 of 42 divers today.");
  await expect(page.locator(".chart-basis")).toContainText("From 41 finished dives.");
  // No group on this device yet: the results offer one.
  await expect(page.getByRole("heading", { name: "Dive with friends" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Make a group" })).toBeVisible();
});

test("asks for the author of a title that several books share, without using a try", async ({ page }) => {
  await open(page, { todayQuestionIds: ["books-fiqh", "quran-animals", "sahabah-badr", "fiqh-madhhabs", "history-ghazawat", "quran-plants", "hadith-collections"] });
  await begin(page);
  await openAnswers(page);
  for (let i = 0; i < 4; i++) {
    await submit(page, "Al-Hidayah");
    await expect(page.locator(".answer-notice")).toHaveText("There are several books called “Al-Hidayah”. Please add the author’s name.");
  }
  await expect(page.locator(".answer-skip")).toHaveText("Skip");
  await noSidewaysScroll(page);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await submit(page, "al-Marghinani");
  await expect(page.locator(".reveal-next")).toBeVisible();
  await expect(page.getByText("Al-Hidayah", { exact: true }).first()).toBeVisible();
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

// ── A wrong answer keeps the question open; small iPhones keep the Arabic question ──

/** A Companion called 'Abdullah first, so a test can give the known wrong answer 'Abdullah ibn Ubayy. */
const ABDULLAH = ["sahabah-named-abdullah", ...QUESTIONS.filter((q) => q.id !== "sahabah-named-abdullah" && !(q as { retired?: boolean }).retired).slice(0, 6).map((q) => q.id)];

test("after a wrong answer, the question still ends when the breath runs out, with the reason and the Arabic question", async ({ page }) => {
  await open(page, { todayQuestionIds: ABDULLAH });
  await begin(page);
  await openAnswers(page);
  await submit(page, "Abdullah Ibn Ubayy");
  await expect(page.locator(".reveal")).toHaveCount(0);
  // 25 s of breath, plus the 5 s held to read the notice.
  await page.clock.runFor(35_000);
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

for (const scrolled of [180, 420, 10_000]) {
  test(`on a small iPhone, when Safari scrolls the page as the keyboard opens (${scrolled} px), the dive settles back with the question and the answer box in view`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 553 });
    await open(page);
    await begin(page);
    await openAnswers(page);
    await page.locator("#answer-input").focus();
    // iOS keeps the page's height but shows only the part above the keyboard, and scrolls the page
    // itself to bring the box into view, measured for the layout before it folds up. Chromium cannot
    // keep the height, so the test shrinks the window and scrolls the way Safari does.
    await page.setViewportSize({ width: 375, height: 300 });
    // The browser reports the new size a moment later in real time, but the page's clock is paused:
    // move it only once the screen has folded up, or the time runs out before the dive can settle.
    await expect(page.locator(".dive")).toHaveAttribute("data-compact", "true");
    // Safari's own scroll comes as the keyboard finishes sliding in, after the screen has folded up.
    await page.clock.runFor(450);
    await page.evaluate((y) => window.scrollTo(0, y), scrolled);
    await page.clock.runFor(1_000);
    await expect(page.locator(".dive")).toHaveAttribute("data-compact", "true");
    for (const target of [page.locator("#question-prompt"), page.locator("#answer-input"), page.locator(".answer-submit")]) {
      const box = (await target.boundingBox())!;
      expect(box.y, "not above the screen").toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, "not under the keyboard").toBeLessThanOrEqual(300);
    }
  });
}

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

// ── English / العربية ──

test("asks for a language on the first visit, and Arabic turns the interface right to left with the questions still in both languages", async ({ page }) => {
  await fakeApi(page, { language: null });
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  const gate = page.getByRole("dialog", { name: /Choose your language/ });
  await expect(gate).toBeVisible();
  // Three buttons and no other words.
  await expect(gate.getByRole("button")).toHaveText(["English", "العربية", "اردو"]);
  expect((await gate.innerText()).split(/\s+/).filter(Boolean)).toHaveLength(3);
  await gate.getByRole("button", { name: "العربية" }).click();
  await expect(gate).toHaveCount(0);
  await page.getByRole("dialog", { name: "كيف تحب أن تبدأ؟" }).getByRole("button", { name: "الوضع العادي" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.getByRole("heading", { name: "الغوصة رقم 1" })).toBeVisible();
  await begin(page, /ابدأ الغوص/);
  const question = await currentQuestion(page);
  // The question is the same and still bilingual.
  await expect(page.locator("#question-prompt")).toHaveText(question.prompt);
  if (question.promptAr) await expect(page.locator(".qcard-prompt-ar")).toHaveText(question.promptAr);
  await openAnswers(page);
  await expect(page.getByRole("button", { name: "أجب", exact: true })).toBeVisible();
  // An English answer still counts, with the same points as in English.
  const right = answerOfLevel(question, 1);
  await page.locator("#answer-input").fill(right.text);
  await page.getByRole("button", { name: "أجب", exact: true }).click();
  await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "accepted");
  await expect(page.locator(".reveal-points")).toHaveText(`+${right.points}`);
  await expect(page.getByRole("button", { name: /واصل الغوص/ })).toBeVisible();
  // The choice is remembered: no question on reload, still Arabic.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("dialog", { name: /Choose your language/ })).toHaveCount(0);
});

test("English on the first visit: the interface stays as it was, left to right", async ({ page }) => {
  await fakeApi(page, { language: null });
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await page.getByRole("dialog", { name: /Choose your language/ }).getByRole("button", { name: "English" }).click();
  await page.getByRole("dialog", { name: "How would you like to start?" }).getByRole("button", { name: "Normal mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: /Begin descent/ })).toBeVisible();
  await noSidewaysScroll(page);
});

test("a wrong answer in Arabic mode gets Arabic feedback and the question stays open", async ({ page }) => {
  await open(page, { language: "ar", todayQuestionIds: ABDULLAH }, /ابدأ الغوص/);
  await begin(page, /ابدأ الغوص/);
  await openAnswers(page);
  // Two tries: the third of a question's 3 tries would end it.
  for (let i = 0; i < 2; i++) {
    await page.locator("#answer-input").fill("Abdullah Ibn Ubayy");
    await page.getByRole("button", { name: "أجب", exact: true }).click();
    await expect(page.locator(".answer-wrong")).toContainText("غير مقبولة");
    // The near miss's own note, in Arabic: no general line, and no English.
    await expect(page.locator(".answer-wrong")).toContainText("رأس المنافقين في المدينة، ولا يُعدّ من الصحابة.");
    await expect(page.locator(".answer-wrong")).not.toContainText("قريبة، لكنها ليست إجابة هذا السؤال.");
    await expect(page.locator(".answer-wrong")).not.toContainText("hypocrites");
    await expect(page.locator(".reveal")).toHaveCount(0);
    await expect(page.locator("#answer-input")).toBeEnabled();
  }
  await page.locator("#answer-input").fill("Abdullah Ibn Ubayy");
  await page.getByRole("button", { name: "أجب", exact: true }).click();
  await expect(page.locator(".reveal-nearmiss")).toHaveText("رأس المنافقين في المدينة، ولا يُعدّ من الصحابة.");
});

test("an Arabic answer counts in English mode, with the same points", async ({ page }) => {
  await open(page);
  await begin(page);
  const question = await currentQuestion(page);
  const right = answerOfLevel(question, 1);
  test.skip(!right.textAr, "this question's best-known answer has no Arabic form");
  await openAnswers(page);
  await submit(page, right.textAr!);
  await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "accepted");
  await expect(page.locator(".reveal-points")).toHaveText(`+${right.points}`);
});

test("changing the language in the middle of a dive keeps the question, the breath and the points", async ({ page }) => {
  await open(page);
  await begin(page);
  const question = await currentQuestion(page);
  await openAnswers(page);
  await submit(page, answerOfLevel(question, 1).text);
  await expect(page.locator(".reveal")).toBeVisible();
  const points = await page.getByTestId("points").textContent();
  await expect(page.locator(".hud-q")).toHaveText("Question 1 of 7");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("radio", { name: "العربية" }).click();
  await page.getByRole("button", { name: "إغلاق" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByTestId("points")).toHaveText(points!);
  await expect(page.locator(".hud-q")).toHaveText("السؤال 1 من 7");
  await page.getByRole("button", { name: "الإعدادات" }).click();
  await page.getByRole("radio", { name: "English" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".hud-q")).toHaveText("Question 1 of 7");
  await expect(page.getByTestId("points")).toHaveText(points!);
  await next(page);
  await expect(page.locator(".hud-q")).toHaveText("Question 2 of 7");
});

test("the Arabic interface fits a small iPhone: no sideways scrolling on the boat, in the dive and in the report", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await open(page, { language: "ar" }, /ابدأ الغوص/);
  await noSidewaysScroll(page);
  await begin(page, /ابدأ الغوص/);
  await noSidewaysScroll(page);
  for (;;) {
    const question = await currentQuestion(page);
    await openAnswers(page);
    await page.locator("#answer-input").fill(answerOfLevel(question, 1).text);
    await page.getByRole("button", { name: "أجب", exact: true }).click();
    const last = (await page.locator(".reveal-next").textContent())?.includes("اصعد");
    await next(page);
    if (last) break;
  }
  await expect(page.getByRole("heading", { name: "تقرير الغوص" })).toBeVisible();
  await noSidewaysScroll(page);
});

// ── اردو ──

const URDU = (urdu as unknown as UrduBank).questions;

/** The question on screen, by its Urdu. */
async function currentUrduQuestion(page: Page): Promise<Question> {
  await expect(page.locator("#question-prompt")).toHaveAttribute("lang", "ur");
  const prompt = (await page.locator("#question-prompt").textContent())?.trim();
  const question = QUESTIONS.find((q) => URDU[q.id]?.prompt === prompt);
  if (!question) throw new Error(`Unknown Urdu prompt on screen: ${prompt}`);
  return question;
}

/** The Urdu name of a well-known answer to the question. */
function urduAnswer(question: Question): string {
  const right = answerOfLevel(question, 1);
  return URDU[question.id].answers[question.answers.find((a) => a.text === right.text)!.id][0];
}

async function submitUrdu(page: Page, text: string) {
  await page.locator("#answer-input").fill(text);
  await page.getByRole("button", { name: "جواب", exact: true }).click();
}

test("Urdu on the first visit: the interface, the questions and the answers are in Urdu, and any of the three languages counts", async ({ page }) => {
  const fetched: string[] = [];
  page.on("request", (r) => fetched.push(new URL(r.url()).pathname));
  await fakeApi(page, { language: null, todayQuestionIds: ["quran-animals", "books-fiqh", "sahabah-badr", "fiqh-madhhabs", "history-ghazawat", "quran-plants", "hadith-collections"] });
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  const gate = page.getByRole("dialog", { name: /Choose your language/ });
  await expect(gate.getByRole("button", { name: "اردو" })).toBeVisible();
  // Nobody downloads the questions' Urdu, or its reading font, before choosing Urdu.
  expect(fetched.filter((path) => /questions\.ur|nastaliq/.test(path))).toEqual([]);
  await gate.getByRole("button", { name: "اردو" }).click();
  await page.getByRole("dialog", { name: "آپ کیسے شروع کرنا چاہیں گے؟" }).getByRole("button", { name: "عام موڈ" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect.poll(() => fetched.filter((path) => /questions\.ur|nastaliq/.test(path)).length).toBe(2);
  await expect(page.getByRole("heading", { name: "غوطہ نمبر 1" })).toBeVisible();
  await begin(page, /غوطہ شروع کریں/);

  // Urdu, English, Arabic: the same answer has the same points, and its Urdu name is shown.
  for (const language of ["ur", "en", "ar"] as const) {
    const question = await currentUrduQuestion(page);
    const right = answerOfLevel(question, 1);
    await openAnswers(page);
    await submitUrdu(page, language === "ur" ? urduAnswer(question) : language === "en" ? right.text : right.textAr!);
    await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "accepted");
    await expect(page.locator(".reveal-points")).toHaveText(`+${right.points}`);
    await expect(page.locator(".reveal-answer")).toContainText(urduAnswer(question));
    await next(page);
  }

  // The choice is remembered, and the dive under way goes on in Urdu.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.getByRole("dialog", { name: /Choose your language/ })).toHaveCount(0);
});

test("the note and the source of a right answer are in Urdu, in the dive and in the report", async ({ page }) => {
  await fakeApi(page, { language: "ur", todayQuestionIds: ["scholars-laqabs", "history-ghazawat", "fiqh-measures", "arabic-nature", "sahabah-badr", "quran-plants", "hadith-collections"] });
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await begin(page, /غوطہ شروع کریں/);
  const more = page.locator(".reveal-more");
  const notes: string[] = [];
  for (let i = 0; i < 7; i++) {
    const question = await currentUrduQuestion(page);
    const answer = question.answers.find((a) => (question.id === "arabic-nature" ? a.text === "Shams" : a.note && !a.from && URDU[question.id].notes?.[a.id]))!;
    const note = URDU[question.id].notes?.[answer.id];
    await openAnswers(page);
    await submitUrdu(page, answer.text);
    await expect(page.locator(".reveal")).toHaveAttribute("data-outcome", "accepted");
    if (!(await more.getAttribute("open")) && (await more.count())) await more.evaluate((d) => ((d as HTMLDetailsElement).open = true));
    if (note) {
      await expect(more).toContainText(note);
      notes.push(note);
    }
    // "شمس (سورج)" already says what the English note ("Sun") does.
    if (answer.text === "Shams") await expect(more).not.toContainText("Sun");
    if (/^Qur'an \d+:\d+$/.test(answer.source ?? "")) await expect(more).toContainText(answer.source!.replace("Qur'an", "حوالہ: قرآن").trim());
    await next(page);
  }
  expect(notes.length).toBeGreaterThan(3);
  for (const note of notes) await expect(page.locator(".log")).toContainText(note);
});

test("a wrong answer in Urdu mode gets its reason in Urdu, and the question stays open", async ({ page }) => {
  await open(page, { language: "ur", todayQuestionIds: ABDULLAH }, /غوطہ شروع کریں/);
  await begin(page, /غوطہ شروع کریں/);
  await openAnswers(page);
  await submitUrdu(page, "Abdullah Ibn Ubayy");
  const wrong = page.locator(".answer-wrong");
  await expect(wrong).toContainText("درست نہیں");
  await expect(wrong).toContainText("منافق");
  await expect(wrong).not.toContainText("hypocrites");
  await expect(page.locator(".reveal")).toHaveCount(0);
  await expect(page.locator("#answer-input")).toBeEnabled();
});

test("changing to Urdu in the middle of a dive turns the question to Urdu and keeps the points", async ({ page }) => {
  await open(page);
  await begin(page);
  const question = await currentQuestion(page);
  await openAnswers(page);
  await submit(page, answerOfLevel(question, 1).text);
  await expect(page.locator(".reveal")).toBeVisible();
  const points = await page.getByTestId("points").textContent();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("radio", { name: "اردو" }).click();
  await page.getByRole("button", { name: "بند کریں" }).click();
  await expect(page.locator(".hud-q")).toHaveText("سوال 1 از 7");
  await expect(page.getByTestId("points")).toHaveText(points!);
  expect((await currentUrduQuestion(page)).id).toBe(question.id);
  await page.getByRole("button", { name: "سیٹنگز" }).click();
  await page.getByRole("radio", { name: "English" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#question-prompt")).toHaveText(question.prompt);
});

test("the Urdu interface fits a small iPhone, with the keyboard open too", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await open(page, { language: "ur" }, /غوطہ شروع کریں/);
  await noSidewaysScroll(page);
  await begin(page, /غوطہ شروع کریں/);
  await noSidewaysScroll(page);
  for (let round = 0; ; round++) {
    const question = await currentUrduQuestion(page);
    await openAnswers(page);
    if (round === 0) {
      // The keyboard leaves about 300 px of an iPhone SE's screen.
      await page.locator("#answer-input").focus();
      await page.setViewportSize({ width: 375, height: 300 });
      await expect(page.locator(".dive")).toHaveAttribute("data-compact", "true");
      for (const target of [page.locator("#question-prompt"), page.locator("#answer-input")]) {
        const box = (await target.boundingBox())!;
        expect(box.y, "not above the screen").toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, "not under the keyboard").toBeLessThanOrEqual(300);
      }
      await page.setViewportSize({ width: 375, height: 553 });
    }
    await submitUrdu(page, urduAnswer(question));
    const last = (await page.locator(".reveal-next").textContent())?.includes("اوپر آئیں");
    await next(page);
    if (last) break;
  }
  await expect(page.getByRole("heading", { name: "غوطے کی رپورٹ" })).toBeVisible();
  await noSidewaysScroll(page);
});

test("a new player is offered easy mode after the language, once, and it starts the easy dive", async ({ page }) => {
  await fakeApi(page, { language: null });
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  const offer = page.getByRole("dialog", { name: "How would you like to start?" });
  await expect(offer).toHaveCount(0);
  await page.getByRole("dialog", { name: /Choose your language/ }).getByRole("button", { name: "English" }).click();
  await expect(offer).toBeVisible();
  // Leaving without choosing does not lose the offer.
  await page.reload();
  await expect(offer).toBeVisible();
  await noSidewaysScroll(page);
  await offer.getByRole("button", { name: "Easy mode" }).click();
  await expect(offer).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Easy dive #1" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Easy dive #1" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await begin(page);
  await expect(page.getByText("Easy dive #1")).toBeVisible();
});

test("players from before are not offered easy mode, and keep their mode", async ({ page }) => {
  // One who has chosen a language but finished no dive.
  await fakeApi(page);
  await page.goto("/");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await expect(page.getByRole("heading", { name: "Dive #1", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // One with a finished dive from before the language choice: asked for the language only.
  await page.evaluate(() => {
    localStorage.setItem("islamic-krillion.settings.v1", JSON.stringify({ language: null }));
    localStorage.setItem("islamic-krillion.dives.v2", JSON.stringify([{ id: "practice-1", mode: "practice", diveNumber: null, at: 1, points: 0, grades: [null] }]));
  });
  await page.reload();
  await page.getByRole("dialog", { name: /Choose your language/ }).getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Dive #1", exact: true })).toBeVisible();
});

test("a new player who opens a friend's challenge gets the challenge first, then the offer", async ({ page }) => {
  await fakeApi(page, { language: null });
  await page.goto("/#challenge=quran-plants.sahabah-badr&score=5");
  await page.clock.pauseAt(new Date(DIVE_ONE.getTime() + 2_000));
  await page.getByRole("dialog", { name: /Choose your language/ }).getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Not now" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("dialog", { name: "How would you like to start?" })).toBeVisible();
});

// ── Nothing jumps between a question and its answer (an iPhone recording, 29 December 2026) ──

/** Where the question card is on the screen, to the nearest pixel. */
const cardTop = (page: Page) => page.locator(".qcard").evaluate((el) => Math.round(el.getBoundingClientRect().top));

for (const height of [553, 647, 760]) {
  test(`on a phone ${height} px tall, the question card stays put from the question to the answer`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height });
    await open(page);
    await begin(page);
    const start = await cardTop(page);
    const size = () => page.locator("#question-prompt").evaluate((el) => getComputedStyle(el).fontSize);
    const asked = await size();
    const boxTop = () => page.locator("#answer-input").evaluate((el) => Math.round(el.getBoundingClientRect().top));
    const box = await boxTop();
    await openAnswers(page);
    // (The box used to scroll the card smoothly a moment after it got focus.)
    await page.clock.runFor(1_000);
    expect(await cardTop(page), "as the answer box opens").toBe(start);
    expect(await boxTop(), "the answer box itself").toBe(box);

    // The rarest kind of answer takes the diver into the Pearl Banks: a new stage name in the header, and its banner.
    await submit(page, answerOfLevel(await currentQuestion(page), 5).text);
    await expect(page.locator(".reveal")).toBeVisible();
    const revealed = await cardTop(page);
    expect(await size(), "the question's letters keep their size").toBe(asked);
    // It may move once, as the answer shows, and only as far as "Dive on" needs.
    if (revealed !== start) {
      const button = (await page.locator(".reveal-next").boundingBox())!;
      expect(Math.abs(button.y + button.height + 8 - height)).toBeLessThanOrEqual(1);
    }
    await page.clock.runFor(2_500);
    await expect(page.locator(".stage-banner")).toBeVisible();
    expect(await cardTop(page), "as the depth counts up and the stage changes").toBe(revealed);
    const banner = (await page.locator(".stage-banner").boundingBox())!;
    const verdict = (await page.locator(".reveal").boundingBox())!;
    expect(banner.y + banner.height, "the banner is clear of the answer").toBeLessThanOrEqual(verdict.y);
    if (revealed === start) expect(banner.y + banner.height, "and of the question").toBeLessThanOrEqual(start);
  });
}

test("on a phone, a page scrolled down to the diver's log does not jump when the answer box opens", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await open(page);
  await begin(page);
  await page.evaluate(() => window.scrollTo(0, 10_000));
  const start = await cardTop(page);
  await openAnswers(page);
  await page.clock.runFor(1_000);
  expect(await cardTop(page)).toBe(start);
});

test("on a small iPhone, the screen unfolds together with the answer, not after it, and Dive on is in view", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  await open(page);
  await begin(page);
  await openAnswers(page);
  await page.locator("#answer-input").focus();
  await page.setViewportSize({ width: 375, height: 300 });
  await expect(page.locator(".dive")).toHaveAttribute("data-compact", "true");
  await submit(page, answerOfLevel(await currentQuestion(page), 1).text);
  await expect(page.locator(".reveal")).toBeVisible();
  // The keyboard is still up, but the screen already has the shape it will keep.
  await expect(page.locator(".dive")).not.toHaveAttribute("data-compact", "true");
  await expect(page.locator(".topbar")).toBeVisible();
  const before = await cardTop(page);
  await page.setViewportSize({ width: 375, height: 553 });
  await page.clock.runFor(1_000);
  expect(await cardTop(page), "nothing moves as the keyboard goes").toBe(before);
  const button = (await page.locator(".reveal-next").boundingBox())!;
  expect(button.y + button.height).toBeLessThanOrEqual(553);
});
