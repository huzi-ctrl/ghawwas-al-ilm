import { answerRarity } from "./rarity";
import { describe, expect, it } from "vitest";
import {
  answerKey,
  answersToQueue,
  ANSWER_MS,
  gameReducer,
  initialGameState,
  isDiving,
  NOTICE_HOLD_MS,
  RELOAD_GRACE_MS,
  endsAfterReload,
  reloadCredit,
  PREVIEW_MS,
  timeLeft,
  totalDepth,
  totalPoints,
  type GameAction,
  type GameState,
} from "./game";
import { getQuestion, type Question } from "./questions";
import urdu from "@/data/questions.ur.json";
import { addUrdu, type UrduBank } from "./urdu";
import { validateAnswer } from "./validation";

const ids = [
  "prophets-named-in-quran",
  "quran-surahs",
  "fiqh-madhhabs",
  "history-ghazawat",
  "sahabah-ten-promised",
  "arabic-letters",
  "geography-quran-places",
];
const questions = ids.map((id) => getQuestion(id) as Question);

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

const T0 = 1_000_000;

function startedAt(t = T0) {
  return run(initialGameState, { type: "start", questions, now: t });
}

describe("dive state machine", () => {
  it("previews for three seconds, then opens a 25-second answer window", () => {
    let s = startedAt();
    expect(s.phase).toBe("preview");
    expect(timeLeft(s)).toBe(PREVIEW_MS);

    s = run(s, { type: "tick", now: T0 + PREVIEW_MS - 1 });
    expect(s.phase).toBe("preview");
    expect(timeLeft(s)).toBe(1);

    s = run(s, { type: "tick", now: T0 + PREVIEW_MS + 40 });
    expect(s.phase).toBe("answering");
    // The window is anchored to the scheduled end of the preview, not to the late tick.
    expect(s.phaseEndsAt).toBe(T0 + PREVIEW_MS + ANSWER_MS);
  });

  it("ignores answers during the preview", () => {
    const s = run(startedAt(), { type: "submit", input: "Musa", now: T0 + 500 });
    expect(s.phase).toBe("preview");
    expect(s.results).toHaveLength(0);
  });

  it("scores an accepted answer and records what was typed", () => {
    const s = run(
      startedAt(),
      { type: "tick", now: T0 + PREVIEW_MS },
      { type: "submit", input: "  Dhul-Kifl ", now: T0 + PREVIEW_MS + 4_200 }
    );
    expect(s.phase).toBe("reveal");
    expect(s.results[0]).toMatchObject({
      questionId: "prophets-named-in-quran",
      input: "Dhul-Kifl",
      outcome: "accepted",
      answerId: "dhul-kifl",
      grade: "shaykhAlIslam",
      points: 100,
      elapsedMs: 4_200,
    });
    expect(totalPoints(s)).toBe(100);
    expect(totalDepth(s)).toBe(1000);
  });

  it("lets a wrong answer be retried while breath remains, and scores the right one", () => {
    let s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "submit", input: "Luqman", now: T0 + PREVIEW_MS + 1000 });
    expect(s.phase).toBe("answering");
    expect(s.results).toHaveLength(0);
    expect(s.notice).toMatchObject({ input: "Luqman", wrong: true });
    expect(s.notice?.reason).toBeTruthy();
    s = run(s, { type: "submit", input: "Musa", now: T0 + PREVIEW_MS + 2000 });
    expect(s.results).toHaveLength(1);
    expect(s.results[0]).toMatchObject({ outcome: "accepted", input: "Musa" });
    // Accepted: further answers to the same question do nothing.
    expect(run(s, { type: "submit", input: "Isa", now: T0 + PREVIEW_MS + 3000 }).results).toHaveLength(1);
  });

  it("ends the question with the wrong answer and its explanation when the player moves on", () => {
    const s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "submit", input: "Luqman", now: T0 + PREVIEW_MS + 1000 }, { type: "skip", now: T0 + PREVIEW_MS + 2000 });
    expect(s.results[0]).toMatchObject({ outcome: "rejected", input: "Luqman" });
    expect(s.results[0].nearMiss?.text).toBe("Luqman");
  });

  it("ends the question on the third try that is not accepted", () => {
    const s = run(
      startedAt(),
      { type: "tick", now: T0 + PREVIEW_MS },
      { type: "submit", input: "Luqman", now: T0 + PREVIEW_MS + 1000 },
      { type: "submit", input: "Luqman", now: T0 + PREVIEW_MS + 2000 },
      { type: "submit", input: "Luqman", now: T0 + PREVIEW_MS + 3000 }
    );
    expect(s.results).toHaveLength(1);
    expect(s.results[0]).toMatchObject({ outcome: "rejected", points: 0, input: "Luqman" });
    expect(s.results[0].nearMiss?.text).toBe("Luqman");
  });

  it("shows the last wrong answer, not a blank, when breath runs out after it", () => {
    const s = run(
      startedAt(),
      { type: "tick", now: T0 + PREVIEW_MS },
      { type: "submit", input: "Luqman", now: T0 + PREVIEW_MS + 1000 },
      // The breath held while the player read why it was wrong.
      { type: "tick", now: T0 + PREVIEW_MS + ANSWER_MS + NOTICE_HOLD_MS }
    );
    expect(s.results[0]).toMatchObject({ outcome: "rejected", input: "Luqman" });
    expect(s.results[0].nearMiss?.text).toBe("Luqman");
  });

  it("ignores a blank submission and keeps the timer running", () => {
    const s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "submit", input: " ", now: T0 + 5000 });
    expect(s.phase).toBe("answering");
  });

  it("times out with no points when the window closes", () => {
    const s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "tick", now: T0 + PREVIEW_MS + ANSWER_MS });
    expect(s.phase).toBe("reveal");
    expect(s.results[0]).toMatchObject({ outcome: "timeout", input: null, points: 0 });
  });

  it("takes an answer sent a moment after the breath ran out as one left in the box", () => {
    const s = run(
      startedAt(),
      { type: "tick", now: T0 + PREVIEW_MS },
      { type: "submit", input: "Musa", now: T0 + PREVIEW_MS + ANSWER_MS + 1 }
    );
    expect(s.results[0]).toMatchObject({ outcome: "accepted", input: "Musa" });
  });

  it("checks an answer left in the box, unsent, when the breath runs out", () => {
    // Right: it scores.
    let s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "draft", input: "Musa", now: T0 + PREVIEW_MS + 5_000 });
    s = run(s, { type: "tick", now: T0 + PREVIEW_MS + ANSWER_MS });
    expect(s.phase).toBe("reveal");
    expect(s.results[0]).toMatchObject({ outcome: "accepted", input: "Musa" });
    expect(s.results[0].points).toBeGreaterThan(0);
    // Wrong (the player may still have been typing): no worse than running out of breath.
    s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "draft", input: "Luqman", now: T0 + PREVIEW_MS + 5_000 });
    s = run(s, { type: "tick", now: T0 + PREVIEW_MS + ANSWER_MS });
    expect(s.results[0].outcome).toBe("timeout");
    // Two letters is still being typed: not judged ("Ik", retest 18 December 2026).
    s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "draft", input: "Ik", now: T0 + PREVIEW_MS + 5_000 });
    s = run(s, { type: "tick", now: T0 + PREVIEW_MS + ANSWER_MS });
    expect(s.results[0].outcome).toBe("timeout");
    // An empty box is still a timeout.
    s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "draft", input: "  ", now: T0 + PREVIEW_MS + 5_000 });
    s = run(s, { type: "tick", now: T0 + PREVIEW_MS + ANSWER_MS });
    expect(s.results[0].outcome).toBe("timeout");
  });

  it("skips straight to a timeout if the tab slept through preview and answer window", () => {
    const s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS + ANSWER_MS + 10_000 });
    expect(s.phase).toBe("reveal");
    expect(s.results[0].outcome).toBe("timeout");
  });

  it("plays seven rounds to the finish", () => {
    const answers = ["Musa", "Al-Mujadilah", "Zahiri", "Buwat", "Sa'id ibn Zayd", "ض", "Majma al-Bahrayn"];
    let s = startedAt();
    let t = T0;
    for (const answer of answers) {
      t += PREVIEW_MS;
      s = run(s, { type: "tick", now: t });
      expect(s.phase).toBe("answering");
      t += 2_000;
      s = run(s, { type: "submit", input: answer, now: t });
      expect(s.phase).toBe("reveal");
      t += 3_000;
      s = run(s, { type: "next", now: t });
    }
    expect(s.phase).toBe("finished");
    // Each answer scores its own grade in the bank.
    const expected = answers.map((answer, i) => {
      const r = validateAnswer(questions[i], answer);
      return r.status === "accepted" ? r.points : 0;
    });
    expect(expected.every((p) => p > 0)).toBe(true);
    expect(s.results.map((r) => r.points)).toEqual(expected);
    expect(totalPoints(s)).toBe(expected.reduce((a, b) => a + b, 0));
    expect(totalDepth(s)).toBe(totalPoints(s) * 10);
  });

  it("resets to idle", () => {
    expect(run(startedAt(), { type: "reset" })).toEqual(initialGameState);
  });
});

describe("daily and practice dives", () => {
  it("starts a practice dive unless told it is a numbered daily dive", () => {
    expect(startedAt()).toMatchObject({ mode: "practice", diveNumber: null });
    const daily = run(initialGameState, { type: "start", questions, now: T0, mode: "daily", diveNumber: 4 });
    expect(daily).toMatchObject({ mode: "daily", diveNumber: 4, phase: "preview" });
  });

  it("restores a saved dive exactly, and its clock carries on from the saved deadline", () => {
    const saved = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "submit", input: "Musa", now: T0 + PREVIEW_MS + 1000 });
    const restored = run(initialGameState, { type: "restore", state: saved });
    expect(restored).toEqual(saved);
    const resumed = run(restored, { type: "next", now: T0 + 60_000 }, { type: "tick", now: T0 + 60_000 + PREVIEW_MS + ANSWER_MS });
    expect(resumed.results[1].outcome).toBe("timeout");
  });

  it("knows when a dive is under way", () => {
    expect(isDiving(initialGameState)).toBe(false);
    expect(isDiving(startedAt())).toBe(true);
  });
});

describe("answers that are not on the list", () => {
  const answering = (checkAvailable: boolean) =>
    run(initialGameState, { type: "start", questions, now: T0, checkAvailable }, { type: "tick", now: T0 + PREVIEW_MS });
  const at = (ms: number) => T0 + PREVIEW_MS + ms;
  const check = (verdict: "ai_accepted" | "ai_rejected" | "pending", reason: string | null = null) => ({
    verdict,
    reason,
    sources: [{ title: "Source", url: "https://example.org" }],
    ref: "row-1",
  });

  it("without an answer checker, keeps the answer for review and lets the player try again", () => {
    let s = run(answering(false), { type: "submit", input: "Yuzarsif", now: at(2_000) });
    expect(s.phase).toBe("answering");
    expect(s.results).toHaveLength(0);
    expect(s.pendingInput).toBe("Yuzarsif");
    expect(s.notice?.input).toBe("Yuzarsif");
    // A second answer that is on the list still scores.
    s = run(s, { type: "submit", input: "Musa", now: at(4_000) });
    expect(s.results[0]).toMatchObject({ outcome: "accepted", points: 10 });
  });

  it("marks an unchecked answer as awaiting review, never as wrong, when breath runs out", () => {
    const s = run(answering(false), { type: "submit", input: "Yuzarsif", now: at(2_000) }, { type: "tick", now: at(ANSWER_MS) });
    expect(s.results[0]).toMatchObject({ outcome: "pending", input: "Yuzarsif", points: 0, check: { verdict: "pending" } });
  });

  it("lets the player keep an unchecked answer and move on", () => {
    const s = run(answering(false), { type: "submit", input: "Yuzarsif", now: at(2_000) }, { type: "keepPending", now: at(3_000) });
    expect(s.phase).toBe("reveal");
    expect(s.results[0]).toMatchObject({ outcome: "pending", input: "Yuzarsif" });
  });

  it("can skip a question that is still being read (leaving a daily dive by the back button)", () => {
    const s = run(startedAt(), { type: "skip", now: T0 + 1_000 });
    expect(s.phase).toBe("reveal");
    expect(s.results[0]).toMatchObject({ outcome: "skipped", points: 0 });
  });

  it("gives a reload's time back to the breath, but no more than RELOAD_GRACE_MS a question", () => {
    const saved = { phase: "answering", phaseEndsAt: 50_000, leftAt: 10_000 };
    expect(reloadCredit(saved, 0, 14_000)).toBe(4_000); // a 4 s reload: all of it back
    expect(reloadCredit(saved, 0, 30_000)).toBe(RELOAD_GRACE_MS); // a long absence: capped
    expect(reloadCredit(saved, 4_000, 14_000)).toBe(RELOAD_GRACE_MS - 4_000); // reloading again: only what is left
    expect(reloadCredit(saved, RELOAD_GRACE_MS, 14_000)).toBe(0);
    expect(reloadCredit({ ...saved, phase: "reveal" }, 0, 14_000)).toBe(0); // no breath running
    expect(reloadCredit({ phase: "answering", phaseEndsAt: 50_000 }, 0, 14_000)).toBe(0); // page not left
  });

  it("does not turn a held breath into breath to spend when the page is reloaded", () => {
    const open = answering(false);
    const left = open.phaseEndsAt! - at(4_000);
    const asked = run(open, { type: "pause", now: at(4_000) }); // "Leave the dive?"
    const saved = { phase: asked.phase, phaseEndsAt: asked.phaseEndsAt, heldUntil: asked.heldUntil, leftAt: at(5_000) };
    expect(endsAfterReload(saved, 0, at(7_000))! - at(7_000)).toBe(left); // just what was left, reload time included
    expect(endsAfterReload(saved, 0, at(300_000))! - at(300_000)).toBe(left);
    // A breath that was not held still gets the reload's time back.
    expect(endsAfterReload({ phase: "answering", phaseEndsAt: at(20_000), heldUntil: null, leftAt: at(5_000) }, 0, at(7_000))).toBe(at(22_000));
    // The hold ran out while the page was away: only the time after it is given back.
    expect(endsAfterReload({ phase: "answering", phaseEndsAt: at(20_000), heldUntil: at(6_000), leftAt: at(5_000) }, 0, at(7_000))).toBe(at(21_000));
    expect(endsAfterReload({ phase: "reveal", phaseEndsAt: null }, 0, at(7_000))).toBeNull();
  });

  it("can skip a question", () => {
    const s = run(answering(false), { type: "skip", now: at(1_000) });
    expect(s.results[0]).toMatchObject({ outcome: "skipped", points: 0, input: null });
  });

  it("pauses the breath timer while the answer checker works", () => {
    const s = run(answering(true), { type: "submit", input: "Yuzarsif", now: at(5_000) });
    expect(s.phase).toBe("checking");
    expect(s.checking).toMatchObject({ input: "Yuzarsif", remainingMs: ANSWER_MS - 5_000 });
    expect(timeLeft(s)).toBe(ANSWER_MS - 5_000);
    // Ticks do not run the clock down while checking.
    expect(run(s, { type: "tick", now: at(ANSWER_MS + 60_000) }).phase).toBe("checking");
  });

  it("scores an answer the checker accepts by the level it was given when accepted", () => {
    const prophets = questions[0];
    const answer = {
      id: "archive-1",
      text: "Yuzarsif",
      textAr: null,
      level: 6 as const,
      aliases: [],
      source: null,
      note: null,
      archive: { status: "ai_accepted" as const, sources: [], reason: "test" },
    };
    const question = { ...prophets, answers: [...prophets.answers, answer] };
    const s = run(
      answering(true),
      { type: "submit", input: "Yuzarsif", now: at(5_000) },
      { type: "checkResult", now: at(9_000), result: { kind: "accepted", answer, question, check: check("ai_accepted") } }
    );
    expect(s.phase).toBe("reveal");
    expect(s.results[0]).toMatchObject({
      outcome: "accepted",
      answerId: "archive-1",
      answerText: "Yuzarsif",
      grade: "shaykhAlIslam",
      points: 100,
      method: "archive",
      elapsedMs: 5_000,
      check: { verdict: "ai_accepted" },
    });
    // The question now knows the answer, so it is recognised without another check.
    expect(s.questions[0].answers.some((a) => a.id === "archive-1")).toBe(true);
  });

  it("holds the breath while a wrong answer's notice is read, until the player types or the hold ends", () => {
    let s = run(answering(true), { type: "submit", input: "Imam Ahmad", now: at(5_000) });
    s = run(s, { type: "checkResult", now: at(8_000), result: { kind: "rejected", check: check("ai_rejected", "A jurist, not a prophet.") } });
    const left = timeLeft({ ...s, now: at(8_000) });
    // Reading the notice costs nothing.
    s = run(s, { type: "tick", now: at(8_000) + NOTICE_HOLD_MS - 1 });
    expect(timeLeft(s)).toBe(left);
    // Typing again ends the hold: the breath runs on from where it was.
    s = run(s, { type: "resume", now: at(10_000) });
    s = run(s, { type: "tick", now: at(11_000) });
    expect(timeLeft(s)).toBe(left - 1_000);
  });

  it("pauses the breath behind 'Leave the dive?' and runs it on from where it was", () => {
    let s = run(answering(false), { type: "pause", now: at(5_000) });
    const left = timeLeft(s);
    s = run(s, { type: "tick", now: at(65_000) });
    expect(s.phase).toBe("answering");
    expect(timeLeft(s)).toBe(left);
    s = run(s, { type: "resume", now: at(65_000) }, { type: "tick", now: at(66_000) });
    expect(timeLeft(s)).toBe(left - 1_000);
  });

  it("counts every wrong answer as one try, whether a known near miss or rejected by the checker", () => {
    // Two answers the checker rejects leave the third try: the question goes on.
    let s = run(answering(true), { type: "submit", input: "Imam Ahmad", now: at(1_000) });
    s = run(s, { type: "checkResult", now: at(2_000), result: { kind: "rejected", check: check("ai_rejected", "No.") } });
    s = run(s, { type: "submit", input: "Imam Malik", now: at(3_000) });
    s = run(s, { type: "checkResult", now: at(4_000), result: { kind: "rejected", check: check("ai_rejected", "No.") } });
    expect(s.phase).toBe("answering");
    expect(s.unlistedTries).toBe(2);
    // The third ends it.
    s = run(s, { type: "submit", input: "Imam Shafi", now: at(5_000) });
    s = run(s, { type: "checkResult", now: at(6_000), result: { kind: "rejected", check: check("ai_rejected", "No.") } });
    expect(s.phase).toBe("reveal");
    expect(s.results[0]).toMatchObject({ outcome: "rejected", input: "Imam Shafi" });
  });

  it("sends an unknown answer left in the box to the checker, and ends the question with its verdict", () => {
    const base = answering(true);
    let s = run(base, { type: "draft", input: "Yuzarsif", now: at(10_000) });
    s = run(s, { type: "tick", now: base.phaseEndsAt! });
    expect(s.phase).toBe("checking");
    expect(s.checking).toMatchObject({ input: "Yuzarsif", remainingMs: 0 });
    // Wrong: no breath is left to try another, so the question ends out of breath.
    const wrong = run(s, { type: "checkResult", now: base.phaseEndsAt! + 2_000, result: { kind: "rejected", check: check("ai_rejected", "Not a prophet.") } });
    expect(wrong.phase).toBe("reveal");
    expect(wrong.results[0].outcome).toBe("timeout");
    // Undecided: kept for review.
    const unsure = run(s, { type: "checkResult", now: base.phaseEndsAt! + 2_000, result: { kind: "unverified", check: check("pending", "Could not tell.") } });
    expect(unsure.results[0]).toMatchObject({ outcome: "pending", input: "Yuzarsif" });
  });

  it("lets the player try again after the checker rejects an answer, with the breath that was left", () => {
    let s = run(
      answering(true),
      { type: "submit", input: "Imam Ahmad", now: at(5_000) },
      { type: "checkResult", now: at(8_000), result: { kind: "rejected", check: check("ai_rejected", "A jurist, not a prophet.") } }
    );
    expect(s.phase).toBe("answering");
    expect(s.notice).toMatchObject({ input: "Imam Ahmad", reason: "A jurist, not a prophet.", wrong: true });
    // The breath was paused while checking: 20 s were left, so it ends 20 s after the verdict,
    // plus the time the notice holds it.
    expect(s.phaseEndsAt).toBe(at(8_000) + NOTICE_HOLD_MS + ANSWER_MS - 5_000);
    s = run(s, { type: "tick", now: s.phaseEndsAt! });
    expect(s.results[0]).toMatchObject({ outcome: "rejected", points: 0, check: { verdict: "ai_rejected", reason: "A jurist, not a prophet." } });
  });

  it("without a checker, keeps the third unlisted answer for review and ends the question", () => {
    const s = run(
      answering(false),
      { type: "submit", input: "Yuzarsif", now: at(1_000) },
      { type: "submit", input: "Zorblax", now: at(2_000) },
      { type: "submit", input: "Quibbet", now: at(3_000) }
    );
    expect(s.results).toHaveLength(1);
    expect(s.results[0]).toMatchObject({ outcome: "pending", input: "Quibbet", check: { verdict: "pending" } });
  });

  it("returns to answering with the breath that was left when the checker cannot decide", () => {
    const s = run(
      answering(true),
      { type: "submit", input: "Yuzarsif", now: at(5_000) },
      { type: "checkResult", now: at(30_000), result: { kind: "unverified", check: check("pending", "Could not reach the checker.") } }
    );
    expect(s.phase).toBe("answering");
    expect(s.phaseEndsAt).toBe(at(30_000) + NOTICE_HOLD_MS + ANSWER_MS - 5_000);
    expect(s.notice).toEqual({ input: "Yuzarsif", reason: "Could not reach the checker." });
    expect(s.pendingInput).toBe("Yuzarsif");
  });

  it("scores an answer by its fixed level, however often players give it", () => {
    const prophets = questions[0];
    const musa = prophets.answers.find((a) => a.text === "Musa")!;
    const s = run(answering(false), { type: "submit", input: "Musa", now: at(1_000) });
    expect(s.results[0].grade).toBe(answerRarity(prophets, musa.id).grade);
    expect(s.results[0].points).toBe(answerRarity(prophets, musa.id).points);
  });
});

describe("answers awaiting review that need sending", () => {
  it("queues an answer kept without the checker; it is marked awaiting review like any other", () => {
    // No checker: the answer is kept, then breath runs out.
    let s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS });
    s = run(s, { type: "submit", input: "Yuzarsif", now: T0 + PREVIEW_MS + 1_000 }, { type: "keepPending", now: T0 + PREVIEW_MS + 2_000 });
    expect(s.results[0]).toMatchObject({ outcome: "pending", check: { verdict: "pending" } });
    expect(answersToQueue(s.results, s.startedAt, new Set())).toEqual([
      { key: answerKey(s.startedAt, ids[0], "Yuzarsif"), questionId: ids[0], input: "Yuzarsif" },
    ]);
  });

  it("skips answers the server or the device already has, and answers that are not pending", () => {
    let s = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS });
    s = run(s, { type: "submit", input: "Yuzarsif", now: T0 + PREVIEW_MS + 1_000 }, { type: "keepPending", now: T0 + PREVIEW_MS + 2_000 });
    expect(answersToQueue(s.results, s.startedAt, new Set([answerKey(s.startedAt, ids[0], "Yuzarsif")]))).toEqual([]);
    const skipped = run(startedAt(), { type: "tick", now: T0 + PREVIEW_MS }, { type: "skip", now: T0 + PREVIEW_MS + 500 });
    expect(answersToQueue(skipped.results, skipped.startedAt, new Set())).toEqual([]);
  });
});

describe("did you mean", () => {
  const tenPromised = questions.indexOf(getQuestion("sahabah-ten-promised") as Question);
  /** A dive whose current question is the ten promised Paradise, answering. */
  function atTenPromised(checkAvailable = false): GameState {
    const s = run(initialGameState, { type: "start", questions, now: T0, checkAvailable });
    return { ...s, round: tenPromised, phase: "answering", phaseEndsAt: T0 + ANSWER_MS, now: T0 };
  }

  it("asks before counting a misspelt name, with the breath still running", () => {
    const s = run(atTenPromised(), { type: "submit", input: "Umar Khatab", now: T0 + 1000 });
    expect(s.phase).toBe("answering");
    expect(s.notice?.suggestion?.text).toBe("'Umar ibn al-Khattab");
    expect(s.phaseEndsAt).toBe(T0 + ANSWER_MS);
    expect(s.results).toHaveLength(0);
  });

  it("counts the suggested answer when the player says yes", () => {
    const s = run(atTenPromised(), { type: "submit", input: "Umar Khatab", now: T0 + 1000 }, { type: "acceptSuggestion", now: T0 + 2000 });
    const r = s.results.at(-1)!;
    expect(s.phase).toBe("reveal");
    expect(r.outcome).toBe("accepted");
    expect(r.method).toBe("suggested");
    expect(r.input).toBe("Umar Khatab");
    const answer = questions[tenPromised].answers.find((a) => a.text === "'Umar ibn al-Khattab")!;
    expect(r.answerId).toBe(answer.id);
    expect(r.points).toBe(answerRarity(questions[tenPromised], answer.id).points);
  });

  it("keeps the answer as typed when the player says no", () => {
    let s = run(atTenPromised(), { type: "submit", input: "Umar Khatab", now: T0 + 1000 }, { type: "declineSuggestion", now: T0 + 2000 });
    expect(s.phase).toBe("answering");
    expect(s.notice).toMatchObject({ input: "Umar Khatab", reason: null });
    expect(s.notice?.suggestion ?? null).toBe(null);
    expect(s.pendingInput).toBe("Umar Khatab");
    // With the checker on, "no" sends it to be checked instead.
    s = run(atTenPromised(true), { type: "submit", input: "Umar Khatab", now: T0 + 1000 }, { type: "declineSuggestion", now: T0 + 2000 });
    expect(s.phase).toBe("checking");
    expect(s.checking?.input).toBe("Umar Khatab");
  });

  it("keeps the typed answer for review if breath runs out while deciding", () => {
    const s = run(atTenPromised(), { type: "submit", input: "Umar Khatab", now: T0 + 1000 }, { type: "tick", now: T0 + ANSWER_MS + 1 });
    expect(s.results.at(-1)).toMatchObject({ outcome: "pending", input: "Umar Khatab" });
  });

  it("ignores yes and no when nothing was suggested", () => {
    const s = atTenPromised();
    expect(run(s, { type: "acceptSuggestion", now: T0 + 10 })).toBe(s);
    expect(run(s, { type: "declineSuggestion", now: T0 + 10 })).toBe(s);
  });
});

describe("a dive in Urdu", () => {
  const dive = structuredClone(["quran-animals", "books-fiqh", "sahabah-badr", ...ids.slice(0, 4)].map((id) => getQuestion(id) as Question));
  addUrdu(dive, urdu as unknown as UrduBank);
  /** The dive with question `round` open for answers. */
  const at = (round: number, checkAvailable = false): GameState => ({
    ...run(initialGameState, { type: "start", questions: dive, now: T0, checkAvailable }),
    round,
    phase: "answering",
    phaseEndsAt: T0 + ANSWER_MS,
    now: T0,
  });

  it("scores the same answer the same in Urdu, Arabic and English", () => {
    const [english, arabic, inUrdu] = ["Bee", "نحل", "شہد کی مکھی"].map((input) => run(at(0), { type: "submit", input, now: T0 + 1000 }).results[0]);
    expect(inUrdu).toMatchObject({ outcome: "accepted", answerId: english.answerId, grade: english.grade, points: english.points });
    expect(arabic.answerId).toBe(english.answerId);
  });

  it("explains a wrong answer in Arabic and Urdu, with the English note kept beside them", () => {
    const s = run(at(0), { type: "submit", input: "بلی", now: T0 + 1000 });
    expect(s.notice).toMatchObject({ wrong: true, nearMiss: true });
    expect(s.notice?.reason).toMatch(/cat/i);
    expect(s.notice?.reasonAr).toMatch(/القطة/);
    expect(s.notice?.reasonUr).toMatch(/بلی/);
  });

  it("names the books in Urdu when it asks which one is meant, and the answer in 'Did you mean …?'", () => {
    const books = run(at(1), { type: "submit", input: "al-Mabsut", now: T0 + 1000 }).notice;
    expect(books?.ambiguousUr).toHaveLength(books!.ambiguous!.length);
    for (const name of books!.ambiguousUr!) expect(name).toMatch(/\(امام .+\)/); // each with its author
    const suggestion = run(at(2), { type: "submit", input: "Umar Khatab", now: T0 + 1000 }).notice?.suggestion;
    expect(suggestion).toMatchObject({ text: "'Umar ibn al-Khattab", textUr: expect.stringMatching(/عمر/) });
  });

  it("keeps the Urdu name of an answer the checker accepted", () => {
    const answer = { ...dive[0].answers[0], id: "arc-1", text: "Ostrich", textAr: "نعامة", textUr: "شتر مرغ", aliases: [], archive: { status: "ai_accepted" as const, sources: [], reason: "test" } };
    const checking = run(at(0, true), { type: "submit", input: "Zzyx Qqwv", now: T0 + 1000 });
    expect(checking.phase).toBe("checking");
    const s = run(checking, {
      type: "checkResult",
      now: T0 + 2000,
      result: { kind: "accepted", answer, question: { ...dive[0], answers: [...dive[0].answers, answer] }, check: { verdict: "ai_accepted", reason: "test", sources: [], ref: "arc-1" } },
    });
    expect(s.results[0]).toMatchObject({ outcome: "accepted", answerText: "Ostrich", answerTextUr: "شتر مرغ" });
  });
});
