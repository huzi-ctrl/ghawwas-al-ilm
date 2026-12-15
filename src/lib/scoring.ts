// Dive totals: points, depth and the scholarly rank. Answer grades are in grades.ts and
// rarity.ts; every number is in src/config/rules.ts.

import { GRADE_POINTS, METRES_PER_POINT, QUESTIONS_PER_DIVE } from "../config/rules";
import { GRADES } from "./grades";
import type { TitleId } from "./titles";

export const QUESTIONS_PER_GAME = QUESTIONS_PER_DIVE;
export { METRES_PER_POINT };
/** The most points one dive can score (seven Shaykh al-Islam answers). */
export const MAX_SCORE = QUESTIONS_PER_DIVE * GRADE_POINTS.shaykhAlIslam; // 700
/** The deepest a dive can go. */
export const MAX_DEPTH = MAX_SCORE * METRES_PER_POINT; // 7,000 m

export function calculateTotal(scores: readonly number[]): number {
  return scores.reduce((total, score) => total + score, 0);
}

/** Metres below the surface for a number of points. */
export function calculateDepth(points: number): number {
  return points * METRES_PER_POINT;
}

export interface ScholarlyRank {
  /** The title nearest the average grade, or null when no answer scored. */
  rank: TitleId | null;
  /** The exact average, from 1 (Layman) to 6 (Shaykh al-Islam), or null when no answer scored. */
  average: number | null;
  /** How many answers the average is taken over. */
  counted: number;
}

/**
 * A dive's scholarly rank: the average grade of the answers that scored (Layman 1 up to Shaykh
 * al-Islam 6), rounded to the nearest title, halves up. Answers without a grade do not count.
 */
export function scholarlyRank(grades: readonly (TitleId | null | undefined)[]): ScholarlyRank {
  const levels = grades.filter((g): g is TitleId => !!g).map((g) => GRADES.indexOf(g) + 1);
  if (levels.length === 0) return { rank: null, average: null, counted: 0 };
  const average = levels.reduce((a, b) => a + b, 0) / levels.length;
  const nearest = Math.min(GRADES.length, Math.max(1, Math.floor(average + 0.5 + 1e-9)));
  return { rank: GRADES[nearest - 1], average, counted: levels.length };
}

/** "3.6": an average grade to one decimal place. */
export function formatAverage(average: number): string {
  return (Math.round(average * 10) / 10).toFixed(1);
}
