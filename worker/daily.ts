// Which daily dive is open, decided here on the server: a player's own clock can't open
// tomorrow's dive early, and the schedule of dives to come never reaches the browser.
//
//   GET /api/today       today's dive: number, date, question ids, when the next one opens
//   GET /api/dives/<n>   a dive that has already opened (for the archive)

import schedule from "../src/data/daily-schedule.json";
import { diveDate, diveNumberAt, nextDiveAt } from "../src/lib/dailyDeal";

interface DailySchedule {
  generatedAt: string;
  dives: string[][];
  /** The easy-mode daily dives (src/lib/easy.ts), day by day like `dives`. */
  easy?: string[][];
}

const SCHEDULE = schedule as DailySchedule;

export interface DiveDto {
  dive: number;
  /** The London calendar date of the dive, YYYY-MM-DD. */
  date: string;
  questionIds: string[];
  /** The easy-mode dive of the same day. */
  easyQuestionIds: string[];
}

export interface TodayDto extends DiveDto {
  /** When the next dive opens (ISO). */
  nextAt: string;
  /** The server's clock (ISO), so the game can count down without trusting the device. */
  now: string;
}

/** Dive n from the frozen schedule, or null past its end. */
export function scheduledDive(n: number): DiveDto | null {
  const ids = SCHEDULE.dives[n - 1];
  const easy = SCHEDULE.easy?.[n - 1] ?? [];
  return ids && ids.length > 0 ? { dive: n, date: diveDate(n), questionIds: ids, easyQuestionIds: easy } : null;
}

export function today(now: Date): TodayDto | null {
  const ms = now.getTime();
  const dive = scheduledDive(diveNumberAt(ms));
  return dive && { ...dive, nextAt: new Date(nextDiveAt(ms)).toISOString(), now: now.toISOString() };
}

/** Dive n if it has opened by `now`, else null (tomorrow's dive is never shown early). */
export function pastDive(n: number, now: Date): DiveDto | null {
  if (!Number.isInteger(n) || n < 1 || n > diveNumberAt(now.getTime())) return null;
  return scheduledDive(n);
}
