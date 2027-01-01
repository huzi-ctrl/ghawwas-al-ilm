// The dive as a pure state machine:
//   idle → preview → answering → (checking) → reveal → … → finished
// Every timed phase ends at an absolute timestamp, so a dive can be resumed after a reload.
//
// An answer is first matched against the question's own list (validation.ts). One that is
// not on the list and is not a known near miss goes to the answer checker when one is
// available (phase "checking": the breath timer stops while it runs). The checker's verdict
// arrives as a "checkResult" action. When it cannot decide, or no checker is available, the
// answer is saved for review and the player may keep it or try another while breath lasts:
// an unchecked answer is never counted as wrong.

import { MAX_UNLISTED_TRIES, ANSWER_SECONDS, READ_SECONDS } from "../config/rules";
import { EASY_ANSWER_SECONDS, EASY_READ_SECONDS } from "./easy";
import type { GradeId } from "./grades";
import type { Answer, NearMiss, Question } from "./questions";
import { answerRarity } from "./rarity";
import { calculateDepth, calculateTotal } from "./scoring";
import { suggestAnswer, validateReply, type MatchMethod } from "./validation";

export const PREVIEW_MS = READ_SECONDS * 1000;
export const ANSWER_MS = ANSWER_SECONDS * 1000;
export const EASY_PREVIEW_MS = EASY_READ_SECONDS * 1000;
export const EASY_ANSWER_MS = EASY_ANSWER_SECONDS * 1000;

/** Time to read a question in this dive (longer in easy mode). */
export function previewMs(state: Pick<GameState, "easy">): number {
  return state.easy ? EASY_PREVIEW_MS : PREVIEW_MS;
}

/** Breath to answer a question in this dive (longer in easy mode). */
export function answerMs(state: Pick<GameState, "easy">): number {
  return state.easy ? EASY_ANSWER_MS : ANSWER_MS;
}
/**
 * After a wrong or uncheckable answer, the breath holds this long so the player can read why,
 * or until they start typing again (a "resume" action), whichever comes first.
 */
export const NOTICE_HOLD_MS = 5000;
/**
 * A reload's time is given back to the breath (retest, 18 December 2026), but at most this much
 * per question in all, so reloading cannot buy time to think.
 */
export const RELOAD_GRACE_MS = 5000;
/**
 * How much of a reload's time goes back to the breath: the time the page was away, but no more than
 * RELOAD_GRACE_MS for one question in all (`usedMs` were given back to this question before).
 */
export function reloadCredit(saved: SavedBreath, usedMs: number, now: number): number {
  const running = (saved.phase === "answering" || saved.phase === "preview") && saved.phaseEndsAt !== null && saved.leftAt !== undefined;
  // A held breath was not running, so there is nothing to give back for that part of the reload.
  return running ? Math.max(0, Math.min(now - Math.max(saved.leftAt!, saved.heldUntil ?? 0), RELOAD_GRACE_MS - usedMs)) : 0;
}

/** The breath of an unfinished dive, as it was saved. */
export interface SavedBreath {
  phase: string;
  phaseEndsAt: number | null;
  /** The breath was held until then (a notice, or "Leave the dive?"): phaseEndsAt counts that hold. */
  heldUntil?: number | null;
  leftAt?: number;
}

/**
 * When the saved phase ends after a reload. The question is on screen again, so a hold ends here
 * with the breath that was left: otherwise reloading behind "Leave the dive?" would turn its ten
 * minutes' pause into breath.
 */
export function endsAfterReload(saved: SavedBreath, usedMs: number, now: number): number | null {
  if (saved.phaseEndsAt === null) return null;
  const holdLeft = Math.max(0, (saved.heldUntil ?? 0) - now);
  return saved.phaseEndsAt - holdLeft + reloadCredit(saved, usedMs, now);
}

/** The longest the breath stays paused behind "Leave the dive?" (the question is hidden meanwhile). */
export const LEAVE_HOLD_MS = 10 * 60_000;

export type Phase = "idle" | "preview" | "answering" | "checking" | "reveal" | "finished";
/** The numbered daily dive (the same seven questions for everyone) or an unlimited practice dive. */
export type DiveMode = "daily" | "practice";
/**
 * accepted: a correct answer, scored by its rarity. rejected: not a valid answer.
 * pending: not on the list and not yet checked, so awaiting review (not counted as wrong).
 * skipped: the player moved on. timeout: breath ran out with no answer.
 */
export type Outcome = "accepted" | "rejected" | "pending" | "skipped" | "timeout";

/** What the answer checker (or a reviewer) said about an answer that is not on the curated list. */
export interface CheckInfo {
  verdict: "ai_accepted" | "ai_rejected" | "verified" | "reviewer_rejected" | "pending" | "unavailable";
  /** One sentence on why, shown to the player. */
  reason: string | null;
  /** The same in Arabic, for players who chose Arabic (the checker's own; null when it gave none). */
  reasonAr?: string | null;
  /** The same in Urdu, for players who chose Urdu. */
  reasonUr?: string | null;
  sources: { title: string; url: string }[];
  /** The archive's id for the answer, used to look up a later review. */
  ref: string | null;
}

export interface RoundResult {
  questionId: string;
  /** What the player typed; null when nothing was submitted. */
  input: string | null;
  outcome: Outcome;
  answerId: string | null;
  /** The accepted answer's name when it came from the answer archive rather than the curated list, and its Urdu name if it has one. */
  answerText?: string | null;
  answerTextUr?: string | null;
  grade: GradeId | null;
  points: number;
  method: MatchMethod | "archive" | null;
  nearMiss: NearMiss | null;
  /** Milliseconds from the start of the answer window to submission. */
  elapsedMs: number | null;
  check?: CheckInfo | null;
}

/** An answer being checked: the breath timer is paused with this much left. */
export interface Checking {
  input: string;
  remainingMs: number;
  elapsedMs: number;
}

/** Shown under the answer box after an answer that could not be checked yet. */
export interface Notice {
  input: string;
  reason: string | null;
  /** The reason in Arabic and in Urdu, when there is one. */
  reasonAr?: string | null;
  reasonUr?: string | null;
  /** The reason is a near miss's note from the question files (written in English, with Arabic and Urdu versions). */
  nearMiss?: boolean;
  /** A listed answer the input is probably a misspelling of: "Did you mean …?" */
  suggestion?: { answerId: string; text: string; textUr?: string | null } | null;
  /** The answer was wrong (a known near miss, or the checker rejected it): try another. */
  wrong?: boolean;
  /** Several books share this title: the player should add the author. Not a wrong answer, and not a try. */
  ambiguous?: boolean;
}

/** The latest wrong answer to the current question, shown if the breath runs out after it. */
export interface WrongTry {
  input: string;
  nearMiss?: NearMiss;
  check?: CheckInfo | null;
}

export interface GameState {
  phase: Phase;
  questions: Question[];
  /** Index of the current question. */
  round: number;
  /** When the current timed phase (preview or answering) ends. */
  phaseEndsAt: number | null;
  /** Latest clock reading, used for rendering countdowns. */
  now: number;
  /** When the dive started; identifies the dive (0 when idle). */
  startedAt: number;
  results: RoundResult[];
  mode: DiveMode;
  /** The daily dive's number, or null for practice. */
  diveNumber: number | null;
  /** For a practice dive replaying a past daily dive from the archive: that dive's number. */
  replayOf?: number | null;
  /** Whether unknown answers can be sent to the answer checker. */
  checkAvailable: boolean;
  checking: Checking | null;
  /** This round's latest answer awaiting review, kept if breath runs out. */
  pendingInput: string | null;
  notice: Notice | null;
  /** Tries not accepted for the current question: wrong or not on the list (see MAX_UNLISTED_TRIES). */
  unlistedTries?: number;
  lastWrong?: WrongTry | null;
  /** The breath is held until then while the player reads a notice (NOTICE_HOLD_MS). */
  heldUntil?: number | null;
  /** What is in the answer box, not yet sent: checked if the breath runs out first. */
  draft?: string;
  /** Reload time given back to the breath so far, for this question (see RELOAD_GRACE_MS). */
  reloadGrace?: { round: number; usedMs: number } | null;
  /** An easy-mode dive: easy questions, longer breath, results kept apart (src/lib/easy.ts). */
  easy?: boolean;
}

/** What the answer checker decided, as the provider reports it. */
export type CheckOutcome =
  | { kind: "accepted"; answer: Answer; question: Question; check: CheckInfo }
  | { kind: "rejected"; check: CheckInfo }
  /** It is a title several books share: the player is asked for the author. */
  | { kind: "ambiguous" }
  | { kind: "unverified"; check: CheckInfo };

export type GameAction =
  | {
      type: "start";
      questions: Question[];
      now: number;
      mode?: DiveMode;
      diveNumber?: number | null;
      /** A practice dive that replays this past daily dive (the archive). */
      replayOf?: number | null;
      checkAvailable?: boolean;
      /** Time aboard before the first question shows (the dive's opening scene). */
      introMs?: number;
      /** An easy-mode dive (longer breath; the caller picks the easy questions). */
      easy?: boolean;
    }
  | { type: "restore"; state: GameState }
  | { type: "tick"; now: number }
  | { type: "submit"; input: string; now: number; /** Skip "Did you mean …?" (the player said no). */ noSuggest?: boolean }
  /** The player confirmed "Did you mean …?": the suggested answer counts. */
  | { type: "acceptSuggestion"; now: number }
  /** The player said no to "Did you mean …?": their own answer goes on as typed. */
  | { type: "declineSuggestion"; now: number }
  | { type: "checkResult"; result: CheckOutcome; now: number }
  | { type: "keepPending"; now: number }
  /** The player started typing again: a held breath runs on. */
  | { type: "resume"; now: number }
  /** The answer box changed (also ends a held breath). */
  | { type: "draft"; input: string; now: number }
  /** "Leave the dive?" is showing: the breath pauses (the question is hidden) until "resume". */
  | { type: "pause"; now: number }
  | { type: "skip"; now: number }
  | { type: "next"; now: number }
  /** Answers accepted since the bank was written arrived for some questions (replaces those questions). */
  | { type: "refresh"; questions?: Question[]; checkAvailable?: boolean }
  | { type: "reset" };

export const initialGameState: GameState = {
  phase: "idle",
  questions: [],
  round: 0,
  phaseEndsAt: null,
  now: 0,
  startedAt: 0,
  results: [],
  mode: "practice",
  diveNumber: null,
  checkAvailable: false,
  checking: null,
  pendingInput: null,
  notice: null,
};

function emptyResult(question: Question, outcome: Outcome, input: string | null = null, elapsedMs: number | null = null): RoundResult {
  return {
    questionId: question.id,
    input,
    outcome,
    answerId: null,
    grade: null,
    points: 0,
    method: null,
    nearMiss: null,
    elapsedMs,
  };
}

/** An archive answer's name, kept with the result: it is not on the question's own list to look up later. */
function archiveName(answer: Answer): Pick<RoundResult, "answerText" | "answerTextUr"> {
  return answer.archive ? { answerText: answer.text, ...(answer.textUr ? { answerTextUr: answer.textUr } : {}) } : { answerText: undefined };
}

const AWAITING_REVIEW: CheckInfo = { verdict: "pending", reason: null, sources: [], ref: null };

/** Breath ran out: the answer awaiting review if there is one, otherwise no answer. */
function outOfBreath(state: GameState, question: Question): RoundResult {
  if (!state.pendingInput) {
    const wrong = state.lastWrong;
    if (wrong) return { ...emptyResult(question, "rejected", wrong.input), nearMiss: wrong.nearMiss ?? null, check: wrong.check };
    return emptyResult(question, "timeout");
  }
  return { ...emptyResult(question, "pending", state.pendingInput), check: AWAITING_REVIEW };
}

function finishRound(state: GameState, result: RoundResult, now: number): GameState {
  return {
    ...state,
    phase: "reveal",
    phaseEndsAt: null,
    now,
    results: [...state.results, result],
    checking: null,
    pendingInput: null,
    notice: null,
    unlistedTries: 0,
    lastWrong: null,
    heldUntil: null,
    draft: "",
  };
}

/** Text shorter than this, left in the box, is taken as still being typed: not judged at all. */
export const MIN_DRAFT_LETTERS = 3;

/**
 * The breath ran out. An answer still in the box, never sent, is taken as if sent at the last
 * moment (players asked for this, 18 December 2026), but it can only help: it scores if right,
 * goes to the answer checker if unknown, and if wrong the question simply ends out of breath, as
 * it would have (the player may still have been typing). Text of under MIN_DRAFT_LETTERS letters
 * is not judged. Otherwise the question ends with what was there (an answer awaiting review, the
 * last wrong one, or nothing).
 */
function timeUp(state: GameState, now: number, typed = state.draft ?? ""): GameState {
  const question = state.questions[state.round];
  const input = typed.trim();
  const letters = [...input.replace(/[\s\p{P}]/gu, "")].length;
  const fresh = letters >= MIN_DRAFT_LETTERS && state.phaseEndsAt !== null && input !== state.pendingInput && input !== state.lastWrong?.input;
  if (!fresh) return finishRound(state, outOfBreath(state, question), now);
  const sent = gameReducer({ ...state, draft: "", heldUntil: null }, { type: "submit", input, now: state.phaseEndsAt! - 1, noSuggest: true });
  if (sent.phase === "reveal" && sent.results[state.round]?.outcome === "accepted") return { ...sent, now };
  // Unknown: the checker decides it; no breath is left to try another.
  if (sent.phase === "checking" && sent.checking) return { ...sent, now, checking: { ...sent.checking, remainingMs: 0 } };
  // Wrong (or anything else): as if it had not been typed.
  return finishRound(state, outOfBreath(state, question), now);
}

/** Holds the breath while a notice is read: it runs on at heldUntil, or when the player types. */
function holdBreath(state: GameState, now: number, ms = NOTICE_HOLD_MS): GameState {
  if (state.phaseEndsAt === null) return state;
  const left = Math.max(0, state.phaseEndsAt - Math.max(now, state.heldUntil ?? 0));
  return { ...state, now, heldUntil: now + ms, phaseEndsAt: now + ms + left };
}

/** Ends a hold early (the player is typing again), keeping the breath that was left. */
function releaseBreath(state: GameState, now: number): GameState {
  if (!state.heldUntil || state.phaseEndsAt === null) return state;
  if (now >= state.heldUntil) return { ...state, heldUntil: null };
  return { ...state, phaseEndsAt: state.phaseEndsAt - (state.heldUntil - now), heldUntil: null, now };
}

/** Why an answer was not accepted: in English, and in Arabic and Urdu where there is one. */
type Reason = Pick<CheckInfo, "reason" | "reasonAr" | "reasonUr">;

/** The Arabic and Urdu of a reason, leaving out what is not there. */
const translations = ({ reasonAr, reasonUr }: Reason) => ({ ...(reasonAr ? { reasonAr } : {}), ...(reasonUr ? { reasonUr } : {}) });

/** A wrong answer: try again while breath and tries remain, otherwise the question ends with it. */
function wrongTry(state: GameState, question: Question, wrong: WrongTry, why: Reason, elapsedMs: number, now: number): GameState {
  const unlistedTries = (state.unlistedTries ?? 0) + 1;
  if (unlistedTries >= MAX_UNLISTED_TRIES) {
    return finishRound(state, { ...emptyResult(question, "rejected", wrong.input, elapsedMs), nearMiss: wrong.nearMiss ?? null, check: wrong.check }, now);
  }
  return holdBreath({ ...state, now, unlistedTries, lastWrong: wrong, notice: { input: wrong.input, reason: why.reason, ...translations(why), ...(wrong.nearMiss ? { nearMiss: true } : {}), wrong: true } }, now);
}

/**
 * Several books share the title typed: the player is asked to add the author. The breath is held to
 * read that once; sending a shared title again straight after does not hold it again.
 */
function askForAuthor(state: GameState, input: string, now: number): GameState {
  const asked = { ...state, now, draft: input, notice: { input, reason: null, ambiguous: true } };
  return state.notice?.ambiguous ? asked : holdBreath(asked, now);
}

/** The question ends with this answer kept for review: the last unlisted try it takes. */
function keptForReview(state: GameState, input: string, now: number): GameState {
  const question = state.questions[state.round];
  return finishRound(state, { ...emptyResult(question, "pending", input, elapsedSince(state, now)), check: AWAITING_REVIEW }, now);
}

function elapsedSince(state: GameState, now: number): number {
  return state.phaseEndsAt === null ? 0 : now - (state.phaseEndsAt - answerMs(state));
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "start": {
      if (action.questions.length === 0) return state;
      return {
        ...initialGameState,
        phase: "preview",
        questions: action.questions,
        phaseEndsAt: action.now + Math.max(0, action.introMs ?? 0) + (action.easy ? EASY_PREVIEW_MS : PREVIEW_MS),
        easy: action.easy ?? false,
        now: action.now,
        startedAt: action.now,
        mode: action.mode ?? "practice",
        diveNumber: action.mode === "daily" ? (action.diveNumber ?? null) : null,
        replayOf: action.mode === "daily" ? null : (action.replayOf ?? null),
        checkAvailable: action.checkAvailable ?? false,
      };
    }

    case "restore":
      return action.state;

    case "tick": {
      const { now } = action;
      if (state.phaseEndsAt === null || now < state.phaseEndsAt) {
        return state.phase === "preview" || state.phase === "answering" ? { ...state, now } : state;
      }
      if (state.phase === "preview") {
        // Anchor the answer window to the scheduled end of the preview, not the tick time.
        const answeringEnds = state.phaseEndsAt + answerMs(state);
        if (now < answeringEnds) return { ...state, phase: "answering", phaseEndsAt: answeringEnds, now };
        return finishRound(state, emptyResult(state.questions[state.round], "timeout"), now);
      }
      if (state.phase === "answering") return timeUp(state, now);
      return state;
    }

    case "resume":
      return state.phase === "answering" || state.phase === "preview" ? releaseBreath(state, action.now) : state;

    case "pause":
      return state.phase === "answering" || state.phase === "preview" ? holdBreath(state, action.now, LEAVE_HOLD_MS) : state;

    case "draft":
      if (state.phase !== "answering") return state;
      return { ...releaseBreath(state, action.now), draft: action.input.slice(0, 200) };

    case "submit": {
      if (state.phase !== "answering") return state;
      state = releaseBreath(state, action.now);
      if (state.phaseEndsAt === null) return state;
      const question = state.questions[state.round];
      const { now } = action;
      // Sent a moment too late: treated like an answer left in the box.
      if (now >= state.phaseEndsAt) return timeUp(state, now, action.input);
      state = { ...state, draft: "" };

      const verdict = validateReply(question, state.notice?.ambiguous ? state.notice.input : null, action.input);
      if (verdict.status === "empty") return state;
      const elapsedMs = elapsedSince(state, now);
      const input = action.input.trim();
      if (verdict.status === "accepted") {
        return finishRound(
          state,
          {
            ...emptyResult(question, "accepted", input, elapsedMs),
            answerId: verdict.answer.id,
            ...archiveName(verdict.answer),
            grade: verdict.grade,
            points: verdict.points,
            method: verdict.answer.archive ? "archive" : verdict.method,
            check: verdict.answer.archive
              ? {
                  verdict: verdict.answer.archive.status,
                  reason: verdict.answer.archive.reason,
                  reasonAr: verdict.answer.archive.reasonAr ?? null,
                  reasonUr: verdict.answer.archive.reasonUr ?? null,
                  sources: verdict.answer.archive.sources,
                  ref: null,
                }
              : undefined,
          },
          now
        );
      }
      if (verdict.status === "ambiguous") {
        // Not a wrong answer: no try is used.
        return askForAuthor(state, input, now);
      }
      if (verdict.nearMiss) {
        const { note, noteAr, noteUr } = verdict.nearMiss;
        return wrongTry(state, question, { input, nearMiss: verdict.nearMiss }, { reason: note, reasonAr: noteAr, reasonUr: noteUr }, elapsedMs, now);
      }
      // Not on the list and not a known near miss. If it looks like a misspelling of one
      // listed answer, ask first; the breath keeps running while the player decides.
      const suggestion = action.noSuggest ? null : suggestAnswer(question, input);
      if (suggestion) {
        return {
          ...state,
          now,
          pendingInput: input,
          notice: {
            input,
            reason: null,
            suggestion: { answerId: suggestion.id, text: suggestion.text, ...(suggestion.textUr ? { textUr: suggestion.textUr } : {}) },
          },
        };
      }
      // Otherwise check it, or keep it for review. Only so many unlisted answers per question.
      const unlistedTries = (state.unlistedTries ?? 0) + 1;
      if (state.checkAvailable) {
        return {
          ...state,
          phase: "checking",
          now,
          checking: { input, remainingMs: state.phaseEndsAt! - now, elapsedMs },
          phaseEndsAt: null,
          notice: null,
          unlistedTries,
        };
      }
      if (unlistedTries >= MAX_UNLISTED_TRIES) return keptForReview(state, input, now);
      return { ...state, now, pendingInput: input, notice: { input, reason: null }, unlistedTries };
    }

    case "checkResult": {
      if (state.phase !== "checking" || !state.checking) return state;
      const { now, result } = action;
      const { input, remainingMs, elapsedMs } = state.checking;
      const question = state.questions[state.round];
      if (result.kind === "accepted") {
        const questions = state.questions.map((q, i) => (i === state.round ? result.question : q));
        const rarity = answerRarity(result.question, result.answer.id);
        return finishRound(
          { ...state, questions },
          {
            ...emptyResult(question, "accepted", input, elapsedMs),
            answerId: result.answer.id,
            ...archiveName(result.answer),
            grade: rarity.grade,
            points: rarity.points,
            method: result.answer.archive ? "archive" : "spelling",
            check: result.check,
          },
          now
        );
      }
      // Sent as the breath ran out (timeUp): nothing is left to try again with. A wrong answer the
      // player may still have been typing counts as running out of breath, nothing worse.
      if (remainingMs <= 0 && result.kind !== "unverified") {
        return finishRound({ ...state, checking: null, phaseEndsAt: null }, outOfBreath(state, question), now);
      }
      if (result.kind === "ambiguous") {
        // The try was counted when the answer went to the checker; being asked for the author is not one.
        const unlistedTries = Math.max(0, (state.unlistedTries ?? 0) - 1);
        return askForAuthor({ ...state, phase: "answering", phaseEndsAt: now + remainingMs, checking: null, unlistedTries }, input, now);
      }
      if (remainingMs <= 0) {
        return finishRound(
          { ...state, checking: null },
          { ...emptyResult(question, "pending", input, elapsedMs), check: result.check.verdict === "pending" ? result.check : AWAITING_REVIEW },
          now
        );
      }
      if (result.kind === "rejected") {
        // Wrong: back to answering with the breath that was left, while tries remain. The try was
        // counted when the answer went to the checker, so it is not counted again here: every
        // wrong answer, known near miss or checked, uses up one try.
        return wrongTry(
          { ...state, phase: "answering", phaseEndsAt: now + remainingMs, checking: null, unlistedTries: Math.max(0, (state.unlistedTries ?? 0) - 1) },
          question,
          { input, check: result.check },
          result.check,
          elapsedMs,
          now
        );
      }
      // Could not decide: back to answering with the breath that was left, unless that was the
      // last unlisted answer the question takes.
      if ((state.unlistedTries ?? 0) >= MAX_UNLISTED_TRIES) {
        return keptForReview({ ...state, phase: "answering", phaseEndsAt: now + remainingMs, checking: null }, input, now);
      }
      return holdBreath(
        {
          ...state,
          phase: "answering",
          phaseEndsAt: now + remainingMs,
          now,
          checking: null,
          pendingInput: input,
          notice: { input, reason: result.check.reason, ...translations(result.check) },
        },
        now
      );
    }

    case "acceptSuggestion": {
      const suggestion = state.notice?.suggestion;
      if (state.phase !== "answering" || state.phaseEndsAt === null || !suggestion || !state.notice) return state;
      const question = state.questions[state.round];
      const { now } = action;
      if (now >= state.phaseEndsAt) return finishRound(state, outOfBreath(state, question), now);
      const answer = question.answers.find((a) => a.id === suggestion.answerId);
      if (!answer) return state;
      const rarity = answerRarity(question, answer.id);
      return finishRound(
        state,
        {
          ...emptyResult(question, "accepted", state.notice.input, elapsedSince(state, now)),
          answerId: answer.id,
          grade: rarity.grade,
          points: rarity.points,
          method: "suggested",
        },
        now
      );
    }

    case "declineSuggestion": {
      if (state.phase !== "answering" || !state.notice?.suggestion) return state;
      return gameReducer(
        { ...state, pendingInput: null, notice: null },
        { type: "submit", input: state.notice.input, now: action.now, noSuggest: true }
      );
    }

    case "keepPending": {
      if (state.phase !== "answering" || !state.pendingInput) return state;
      const question = state.questions[state.round];
      return finishRound(
        state,
        { ...emptyResult(question, "pending", state.pendingInput, elapsedSince(state, action.now)), check: AWAITING_REVIEW },
        action.now
      );
    }

    case "skip": {
      // A question still being read can be skipped too (leaving a daily dive by the back button).
      if (state.phase === "preview") return finishRound(state, emptyResult(state.questions[state.round], "skipped", null, 0), action.now);
      if (state.phase !== "answering") return state;
      const question = state.questions[state.round];
      if (state.pendingInput) return gameReducer(state, { type: "keepPending", now: action.now });
      // Moving on after a wrong answer: the question ends with it, and its explanation.
      const wrong = state.lastWrong;
      if (wrong) {
        return finishRound(
          state,
          { ...emptyResult(question, "rejected", wrong.input, elapsedSince(state, action.now)), nearMiss: wrong.nearMiss ?? null, check: wrong.check },
          action.now
        );
      }
      return finishRound(state, emptyResult(question, "skipped", null, elapsedSince(state, action.now)), action.now);
    }

    case "next": {
      if (state.phase !== "reveal") return state;
      const nextRound = state.round + 1;
      if (nextRound >= state.questions.length) {
        return { ...state, phase: "finished", phaseEndsAt: null, now: action.now };
      }
      return { ...state, phase: "preview", round: nextRound, phaseEndsAt: action.now + previewMs(state), now: action.now };
    }

    case "refresh": {
      if (state.phase === "idle" || state.phase === "finished") return state;
      const replace = new Map((action.questions ?? []).map((q) => [q.id, q]));
      return {
        ...state,
        questions: replace.size ? state.questions.map((q) => replace.get(q.id) ?? q) : state.questions,
        checkAvailable: action.checkAvailable ?? state.checkAvailable,
      };
    }

    case "reset":
      return initialGameState;
  }
}

/** Identifies one answer of one dive, for keeping track of which answers have been sent for review. */
export function answerKey(startedAt: number, questionId: string, input: string): string {
  return `${startedAt}|${questionId}|${input}`;
}

/**
 * The dive's answers awaiting review that still need queueing on the device: every pending
 * answer, except those in `handled` (the server saved them, or they were queued already).
 */
export function answersToQueue(
  results: readonly RoundResult[],
  startedAt: number,
  handled: ReadonlySet<string>
): { key: string; questionId: string; input: string }[] {
  const out: { key: string; questionId: string; input: string }[] = [];
  for (const r of results) {
    if (r.outcome !== "pending" || !r.input) continue;
    const key = answerKey(startedAt, r.questionId, r.input);
    if (!handled.has(key)) out.push({ key, questionId: r.questionId, input: r.input });
  }
  return out;
}

export function totalPoints(state: Pick<GameState, "results">): number {
  return calculateTotal(state.results.map((r) => r.points));
}

export function totalDepth(state: Pick<GameState, "results">): number {
  return calculateDepth(totalPoints(state));
}

export function currentQuestion(state: GameState): Question | undefined {
  return state.questions[state.round];
}

/** Milliseconds left in the current timed phase (0 when untimed; the paused breath while checking). */
export function timeLeft(state: GameState): number {
  if (state.phase === "checking" && state.checking) return state.checking.remainingMs;
  if (state.heldUntil && state.phaseEndsAt !== null && state.now < state.heldUntil) return Math.max(0, state.phaseEndsAt - state.heldUntil);
  return state.phaseEndsAt === null ? 0 : Math.max(0, state.phaseEndsAt - state.now);
}

/** Milliseconds of the opening scene still to run: the diver is going over the side and the first question is not shown yet. */
export function introLeft(state: GameState): number {
  if (state.phase !== "preview" || state.round !== 0 || state.phaseEndsAt === null) return 0;
  return Math.max(0, state.phaseEndsAt - state.now - previewMs(state));
}

/** Whether the breath is held while the player reads a notice. */
export function breathHeld(state: GameState): boolean {
  return (state.phase === "answering" || state.phase === "preview") && !!state.heldUntil && state.now < state.heldUntil;
}

/** True while a dive is under way (a question is showing, open, being checked or revealed). */
export function isDiving(state: Pick<GameState, "phase">): boolean {
  return state.phase === "preview" || state.phase === "answering" || state.phase === "checking" || state.phase === "reveal";
}
