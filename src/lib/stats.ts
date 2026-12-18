// Personal statistics, from the dives remembered on this device only. Nothing here
// describes other players: the game has no server yet, so it makes no such claims.

import { MAX_SCORE } from "./scoring";
import type { DiveRecord } from "./storage";

/** How the dive compares with the player's other dives on this device. */
export function deeperThanShare(
  history: readonly Pick<DiveRecord, "id" | "points">[],
  dive: Pick<DiveRecord, "id" | "points">
): { percent: number; others: number } | null {
  const others = history.filter((d) => d.id !== dive.id);
  if (others.length === 0) return null;
  const below = others.filter((d) => d.points < dive.points).length;
  return { percent: Math.round((100 * below) / others.length), others: others.length };
}

/** Dives within which only one missed day is forgiven (the streak saver). */
export const STREAK_SAVER_DIVES = 30;

/**
 * The daily streak up to today (or up to yesterday while today's dive is open): consecutive
 * daily dives completed, where one missed day is forgiven if no other was in the 30 dives
 * after it. Two missed days in a row always end it, and a forgiven day does not add to it.
 */
export function dailyStreakInfo(
  history: readonly Pick<DiveRecord, "mode" | "diveNumber" | "easy">[],
  today: number,
  easy = false
): { days: number; saved: number[] } {
  // Easy-mode daily dives keep a streak of their own.
  const done = new Set(
    history.filter((d) => d.mode === "daily" && d.diveNumber !== null && !!d.easy === easy).map((d) => d.diveNumber as number)
  );
  let n = done.has(today) ? today : today - 1;
  let days = 0;
  const saved: number[] = [];
  while (n >= 1) {
    if (done.has(n)) {
      days++;
      n--;
      continue;
    }
    const lastSaved = saved.length ? saved[saved.length - 1] : Infinity;
    if (done.has(n - 1) && lastSaved - n >= STREAK_SAVER_DIVES) {
      saved.push(n);
      n--;
      continue;
    }
    break;
  }
  return { days, saved: days > 0 ? saved : [] };
}

/** The daily streak in days (see dailyStreakInfo). */
export function dailyStreak(history: readonly Pick<DiveRecord, "mode" | "diveNumber" | "easy">[], today: number, easy = false): number {
  return dailyStreakInfo(history, today, easy).days;
}

/**
 * A smoothed distribution of scores (a Gaussian kernel density estimate), sampled in
 * `columns` equal steps from 0 to the maximum score and scaled so the peak is 1.
 */
export function scoreCurve(scores: readonly number[], columns = 35): number[] {
  if (scores.length === 0) return Array(columns).fill(0);
  const n = scores.length;
  const mean = scores.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(scores.reduce((s, x) => s + (x - mean) ** 2, 0) / n);
  // Silverman's rule of thumb, with a floor so one or two dives still draw a visible hill.
  const bandwidth = Math.max(35, 1.06 * sd * n ** -0.2);
  const step = MAX_SCORE / (columns - 1);
  const values = Array.from({ length: columns }, (_, i) => {
    const x = i * step;
    return scores.reduce((s, score) => s + Math.exp(-0.5 * ((x - score) / bandwidth) ** 2), 0);
  });
  const peak = Math.max(...values);
  return values.map((v) => (peak > 0 ? v / peak : 0));
}
