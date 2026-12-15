// Answer grades: the six rarity categories an accepted answer can fall into, with their
// points. Each answer's grade comes from its judged level (rarity.ts).

import { GRADE_ORDER, GRADE_POINTS, type TitleId } from "../config/rules";
import { isTitleId, TITLES } from "./titles";

export type GradeId = TitleId;

/** From the most common answers to the rarest. */
export const GRADES: readonly GradeId[] = GRADE_ORDER;

export function gradePoints(grade: GradeId): number {
  return GRADE_POINTS[grade];
}

export function gradeIndex(grade: GradeId): number {
  return GRADES.indexOf(grade);
}

export function gradeLabel(grade: GradeId): string {
  return TITLES[grade].label;
}

export const isGradeId = isTitleId;

/** Saved dives from before the grades used six rarity tiers; this is how they read now. */
export const LEGACY_TIER_GRADE: Readonly<Record<string, GradeId>> = {
  plankton: "talib",
  tooClever: "talib",
  schooler: "alim",
  rare: "mufti",
  deepCut: "muftiAmm",
  oneInAKrillion: "shaykhAlIslam",
};

/** A grade from a saved value that may be a grade id or one of the old tier ids. */
export function gradeFromSaved(value: unknown): GradeId | null {
  if (isGradeId(value)) return value;
  if (typeof value === "string" && value in LEGACY_TIER_GRADE) return LEGACY_TIER_GRADE[value];
  return null;
}
