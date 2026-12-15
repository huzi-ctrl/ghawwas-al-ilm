// The daily dive: one numbered set of seven questions per calendar day, the same for every
// player.
//
// Each day's questions are frozen in src/data/daily-schedule.json (written by
// `npm run schedule`), so editing the question bank never changes a dive that is already
// scheduled. Days past the end of the schedule are dealt from the current bank with the same
// rules (dailyDeal.ts) until the schedule is extended.

import schedule from "@/data/daily-schedule.json";
import { dealDailyQuestions, diveNumberFor } from "./dailyDeal";
import { getQuestion, QUESTIONS, type Question } from "./questions";
import { QUESTIONS_PER_GAME } from "./scoring";

export { diveNumberFor };

/** The frozen schedule: `dives[n - 1]` holds the question ids of dive n. */
export interface DailySchedule {
  generatedAt: string;
  dives: string[][];
}

export const DAILY_SCHEDULE = schedule as DailySchedule;

/** Milliseconds until the next dive opens at local midnight. */
export function msUntilNextDive(date: Date): number {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return Math.max(0, midnight.getTime() - date.getTime());
}

/**
 * The questions of daily dive `diveNumber`, in the order they are asked: from the frozen
 * schedule when it covers that day, otherwise dealt from `pool` (the current bank).
 */
export function dailyQuestions(diveNumber: number, pool?: readonly Question[], count = QUESTIONS_PER_GAME): Question[] {
  if (!pool) {
    const ids = DAILY_SCHEDULE.dives[Math.max(1, Math.floor(diveNumber)) - 1];
    const frozen = ids?.map((id) => getQuestion(id));
    if (frozen && frozen.length > 0 && frozen.every((q) => q)) return frozen as Question[];
  }
  return dealDailyQuestions(diveNumber, pool ?? QUESTIONS, count);
}
