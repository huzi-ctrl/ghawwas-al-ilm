// How a daily dive's total compares with everyone else's: "deeper than X% of divers today".
//
// The server counts finished daily dives anonymously (worker/scores.ts). Until a dive has
// MIN_REAL_PLAYS of them, the comparison uses an estimate worked out from the dive's own
// questions: players mostly give the best-known answers, sometimes rarer ones, and miss some.
// The estimate is exact for that model (no random sampling), so every player sees the same.

import { GRADE_POINTS } from "../config/rules";
import { gradeForLevel, LEVELS, type Level } from "./rarity";
import type { Question } from "./questions";
import { MAX_SCORE } from "./scoring";

/** Real scores needed before they replace the estimate. */
export const MIN_REAL_PLAYS = 10;

/** Points come in steps of 5, so a distribution has one slot per possible total. */
const STEP = 5;
const SLOTS = MAX_SCORE / STEP + 1;

/** Share of players who score nothing on a question (no answer, a wrong one, or out of breath). */
export const MISS_RATE = 0.25;

/** How often players reach for an answer of each level, before allowing for the levels a question has. */
const LEVEL_PULL: Record<Level, number> = { 1: 0.4, 2: 0.25, 3: 0.15, 4: 0.1, 5: 0.06, 6: 0.04 };

/** Probability of each points total (index = points / 5). */
export type Distribution = number[];

/** One question's chances: points → probability. */
function questionOutcomes(question: Pick<Question, "answers">): Map<number, number> {
  const present = LEVELS.filter((l) => question.answers.some((a) => a.level === l));
  const pull = present.reduce((sum, l) => sum + LEVEL_PULL[l], 0);
  const out = new Map<number, number>([[0, MISS_RATE]]);
  if (pull === 0) return new Map([[0, 1]]);
  for (const level of present) {
    const points = GRADE_POINTS[gradeForLevel(level)];
    out.set(points, (out.get(points) ?? 0) + (1 - MISS_RATE) * (LEVEL_PULL[level] / pull));
  }
  return out;
}

/** The estimated spread of totals for a dive's questions. */
export function simulatedDistribution(questions: readonly Pick<Question, "answers">[]): Distribution {
  let dist = new Array<number>(SLOTS).fill(0);
  dist[0] = 1;
  for (const q of questions) {
    const next = new Array<number>(SLOTS).fill(0);
    for (const [points, p] of questionOutcomes(q)) {
      const shift = points / STEP;
      for (let i = 0; i + shift < SLOTS; i++) if (dist[i] > 0) next[i + shift] += dist[i] * p;
    }
    dist = next;
  }
  return dist;
}

/** A distribution from real counts: [points, plays] pairs. */
export function realDistribution(histogram: readonly (readonly [number, number])[]): Distribution {
  const dist = new Array<number>(SLOTS).fill(0);
  const total = histogram.reduce((sum, [, n]) => sum + n, 0);
  if (total === 0) return dist;
  for (const [points, n] of histogram) {
    const i = Math.round(points / STEP);
    if (i >= 0 && i < SLOTS) dist[i] += n / total;
  }
  return dist;
}

/** Share of divers (0–100, rounded) who finished strictly shallower than `points`. */
export function deeperThanPercent(dist: Distribution, points: number): number {
  const below = dist.slice(0, Math.max(0, Math.round(points / STEP))).reduce((a, b) => a + b, 0);
  return Math.round(100 * Math.min(1, Math.max(0, below)));
}

export interface CrowdComparison {
  percent: number;
  /** "real" once enough divers have finished this dive, else "estimated". */
  basis: "real" | "estimated";
  /** Real finished dives counted so far. */
  plays: number;
  dist: Distribution;
}

/** Compares a total with the real scores if there are enough, otherwise with the estimate. */
export function compareWithCrowd(
  questions: readonly Pick<Question, "answers">[],
  points: number,
  real: { plays: number; histogram: readonly (readonly [number, number])[] } | null
): CrowdComparison {
  const plays = real?.plays ?? 0;
  const basis = plays >= MIN_REAL_PLAYS ? "real" : "estimated";
  const dist = basis === "real" ? realDistribution(real!.histogram) : simulatedDistribution(questions);
  return { percent: deeperThanPercent(dist, points), basis, plays, dist };
}

/**
 * A total's place among everyone's: 1 + how many scored more (a tie shares the place), out of
 * all who finished. The player counts once even if their own dive has not been counted yet.
 */
export function placeAmong(histogram: readonly (readonly [number, number])[], points: number): { place: number; of: number } {
  const place = 1 + histogram.reduce((sum, [p, n]) => (p > points ? sum + n : sum), 0);
  const plays = histogram.reduce((sum, [, n]) => sum + n, 0);
  const counted = histogram.some(([p, n]) => p === points && n > 0);
  return { place, of: plays + (counted ? 0 : 1) };
}

/** A distribution resampled to `columns` bars, scaled so the tallest is 1 (for the chart). */
export function columnsOf(dist: Distribution, columns: number): number[] {
  const out = new Array<number>(columns).fill(0);
  dist.forEach((p, i) => {
    out[Math.min(columns - 1, Math.floor((i / dist.length) * columns))] += p;
  });
  const max = Math.max(...out);
  return max > 0 ? out.map((v) => v / max) : out;
}
