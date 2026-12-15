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

/** Consecutive daily dives completed up to today (or up to yesterday while today's is open). */
export function dailyStreak(history: readonly Pick<DiveRecord, "mode" | "diveNumber">[], today: number): number {
  const done = new Set(
    history.filter((d) => d.mode === "daily" && d.diveNumber !== null).map((d) => d.diveNumber as number)
  );
  let n = done.has(today) ? today : today - 1;
  let streak = 0;
  while (done.has(n)) {
    streak++;
    n--;
  }
  return streak;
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
