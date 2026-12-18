// The diving report: what a finished dive adds up to, and the milestones it reached.

import type { RoundResult } from "./game";
import { GRADES, type GradeId } from "./grades";
import { calculateDepth, calculateTotal, scholarlyRank, type ScholarlyRank } from "./scoring";
import { pearlFor, stageFor, STAGES, type Pearl, type Stage } from "./sea";
import type { DiveRecord } from "./storage";

export interface Achievement {
  id: string;
  /** The count the achievement is about, where it has one (the interface words it in either language). */
  n: number;
  title: string;
  detail: string;
}

export interface DiveSummary {
  points: number;
  depth: number;
  /** The average grade of the answers that scored, and the title nearest it. */
  scholarly: ScholarlyRank;
  /** Decided by the dive's total points. */
  pearl: Pearl;
  /** The deepest stage reached. */
  stage: Stage;
  /** Answers and points for each grade. */
  grades: Record<GradeId, { count: number; points: number }>;
  /** Questions where the player submitted an answer (not skipped or out of breath). */
  submitted: number;
  correct: number;
  rejected: number;
  pending: number;
  skipped: number;
  outOfBreath: number;
  /** Correct answers the player had not given in their earlier dives saved on this device. */
  uniqueValid: number;
  /** Correct answers that were not on the curated list and were accepted by the answer checker or a reviewer. */
  fromArchive: number;
  /** Stages entered on the way down (after the first). */
  milestones: Stage[];
  achievements: Achievement[];
}

/** Answer ids already given per question in earlier dives (only dives that kept their answers). */
function earlierAnswers(history: readonly DiveRecord[], diveId: string): Map<string, Set<string>> {
  const seen = new Map<string, Set<string>>();
  for (const dive of history) {
    if (dive.id === diveId) continue;
    for (const r of dive.rounds ?? []) {
      if (r.outcome !== "accepted" || !r.answerId) continue;
      if (!seen.has(r.questionId)) seen.set(r.questionId, new Set());
      seen.get(r.questionId)!.add(r.answerId);
    }
  }
  return seen;
}

export function summariseDive(results: readonly RoundResult[], history: readonly DiveRecord[] = [], diveId = ""): DiveSummary {
  const points = calculateTotal(results.map((r) => r.points));
  const depth = calculateDepth(points);
  const grades = Object.fromEntries(GRADES.map((g) => [g, { count: 0, points: 0 }])) as DiveSummary["grades"];
  for (const r of results) {
    if (r.outcome !== "accepted" || !r.grade) continue;
    grades[r.grade].count++;
    grades[r.grade].points += r.points;
  }
  const count = (o: RoundResult["outcome"]) => results.filter((r) => r.outcome === o).length;
  const correct = count("accepted");
  const earlier = earlierAnswers(history, diveId);
  const uniqueValid = results.filter((r) => r.outcome === "accepted" && r.answerId && !earlier.get(r.questionId)?.has(r.answerId)).length;
  const fromArchive = results.filter((r) => r.outcome === "accepted" && r.method === "archive").length;
  const stage = stageFor(depth);
  const milestones = STAGES.filter((s) => s.from > 0 && s.from <= depth && points > 0);
  const pearl = pearlFor(depth, points);

  const achievements: Achievement[] = [];
  const rare = grades.mufti.count + grades.muftiAmm.count + grades.shaykhAlIslam.count;
  if (correct === results.length && results.length > 0) {
    achievements.push({ id: "full-catch", n: results.length, title: "A full catch", detail: `All ${results.length} answers were correct.` });
  }
  if (correct >= 5 && grades.layman.count + grades.talib.count === 0) {
    achievements.push({ id: "no-easy-answers", n: correct, title: "No easy answers", detail: "Every correct answer was of Scholar grade or rarer." });
  }
  if (rare >= 3) {
    achievements.push({ id: "three-rare", n: rare, title: "Deep knowledge", detail: `${rare} answers of Mufti grade or rarer.` });
  }
  if (grades.shaykhAlIslam.count >= 2) {
    achievements.push({ id: "two-shaykh", n: grades.shaykhAlIslam.count, title: "Back to the depths", detail: `${grades.shaykhAlIslam.count} Shaykh al-Islam answers in one dive.` });
  } else if (grades.shaykhAlIslam.count === 1) {
    achievements.push({ id: "one-shaykh", n: 1, title: "A Shaykh al-Islam answer", detail: "One answer almost nobody gives." });
  }
  if (fromArchive > 0) {
    achievements.push({
      id: "archive",
      n: fromArchive,
      title: "Beyond the list",
      detail: `${fromArchive} correct ${fromArchive === 1 ? "answer was" : "answers were"} not on the curated list.`,
    });
  }
  const before = history.filter((d) => d.id !== diveId);
  if (before.length > 0 && points > Math.max(...before.map((d) => d.points))) {
    achievements.push({ id: "deepest", n: before.length, title: "Your deepest dive yet", detail: `Deeper than all ${before.length} of your earlier dives on this device.` });
  }
  if (pearl.id === "durrah") {
    achievements.push({ id: "legendary", n: 1, title: "The legendary pearl", detail: "You reached the Shoreless Sea and brought up Durrat al-ʿIlm." });
  }

  return {
    points,
    depth,
    scholarly: scholarlyRank(results.map((r) => (r.outcome === "accepted" ? r.grade : null))),
    pearl,
    stage,
    grades,
    submitted: results.filter((r) => r.input !== null).length,
    correct,
    rejected: count("rejected"),
    pending: count("pending"),
    skipped: count("skipped"),
    outOfBreath: count("timeout"),
    uniqueValid,
    fromArchive,
    milestones,
    achievements,
  };
}
