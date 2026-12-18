// The daily dive: one numbered set of seven questions per day, the same for every player.
//
// On the website the server says which dive is open and what its questions are
// (GET /api/today, worker/daily.ts): the days still to come are frozen in
// src/data/daily-schedule.json, which only the server reads, so they never reach the browser
// and a changed device clock can't open them early. The offline copy of the game has no
// server: it works the day out from the device clock and deals the questions itself.

import { dealDailyQuestions, diveNumberAt, nextDiveAt } from "./dailyDeal";
import { isEasyQuestion } from "./easy";
import { getQuestion, QUESTIONS, type Question } from "./questions";
import { QUESTIONS_PER_GAME } from "./scoring";

export { diveNumberAt, diveNumberFor, nextDiveAt } from "./dailyDeal";

/** Today's dive, as the game knows it. */
export interface TodayInfo {
  /** The dive number; 0 while not known yet. */
  dive: number;
  /** Its question ids from the server, or null when the game deals them itself (offline copy). */
  questionIds: string[] | null;
  /** The easy-mode dive's question ids from the server, or null (dealt by the game itself). */
  easyQuestionIds?: string[] | null;
  /** When the next dive opens (ms since 1970, by the server's clock). */
  nextAt: number;
  /** Server clock minus device clock, in ms: add it to Date.now() for the server's time. */
  offsetMs: number;
  source: "server" | "device" | "unknown";
}

export const UNKNOWN_TODAY: TodayInfo = { dive: 0, questionIds: null, nextAt: 0, offsetMs: 0, source: "unknown" };

/** Today from the device clock, for the copy of the game that has no server. */
export function todayFromDevice(nowMs: number): TodayInfo {
  return { dive: diveNumberAt(nowMs), questionIds: null, nextAt: nextDiveAt(nowMs), offsetMs: 0, source: "device" };
}

/** Milliseconds until the next dive opens. */
export function msUntilNextDive(today: TodayInfo, deviceNowMs: number): number {
  return Math.max(0, today.nextAt - (deviceNowMs + today.offsetMs));
}

/** The questions of a dive: the server's ids when given, otherwise dealt from the bank. */
export function dailyQuestions(dive: number, questionIds?: readonly string[] | null, count = QUESTIONS_PER_GAME, easy = false): Question[] {
  if (questionIds && questionIds.length > 0) {
    const found = questionIds.map((id) => getQuestion(id)).filter((q): q is Question => !!q);
    if (found.length > 0) return found;
  }
  return dealDailyQuestions(dive, easy ? EASY_QUESTIONS : QUESTIONS, count);
}

/** The questions easy mode asks (src/lib/easy.ts). */
export const EASY_QUESTIONS: Question[] = QUESTIONS.filter(isEasyQuestion);
