// How rare an accepted answer is, and so its grade and points.
//
// Rarity is a fixed judgement. Every answer carries a familiarity level from 1 (an answer
// anyone might give) to 6 (one only specialists would know), judged once when the answer was
// written and never changed by how players answer. Level N is the Nth grade, from Layman to
// Shaykh al-Islam (src/config/rules.ts). An answer accepted later, by the answer checker or a
// reviewer, is given its level once, when it is accepted.

import { gradePoints, GRADES, type GradeId } from "./grades";
import type { Answer, Question } from "./questions";

export type Level = 1 | 2 | 3 | 4 | 5 | 6;

export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5, 6];

export interface Rarity {
  grade: GradeId;
  points: number;
}

export function isLevel(value: unknown): value is Level {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 6;
}

/** The grade an answer of this level earns. */
export function gradeForLevel(level: Level): GradeId {
  return GRADES[level - 1];
}

/** The rarity of one answer, from its level. */
export function rarityOf(answer: Pick<Answer, "level">): Rarity {
  const grade = gradeForLevel(isLevel(answer.level) ? answer.level : 6);
  return { grade, points: gradePoints(grade) };
}

const cache = new WeakMap<object, Map<string, Rarity>>();

/** The rarity of every answer of a question (memoised per question object). */
export function questionRarity(question: Pick<Question, "answers">): Map<string, Rarity> {
  let table = cache.get(question);
  if (!table) {
    table = new Map(question.answers.map((a) => [a.id, rarityOf(a)]));
    cache.set(question, table);
  }
  return table;
}

/** The rarity of one answer of a question; an unknown id counts as the rarest grade. */
export function answerRarity(question: Pick<Question, "answers">, answerId: string): Rarity {
  return questionRarity(question).get(answerId) ?? { grade: "shaykhAlIslam", points: gradePoints("shaykhAlIslam") };
}
