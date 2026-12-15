// Career ranks: game titles earned by diving over time. They are separate from the
// rarity of individual answers (which sets a dive's score), and they are not religious
// qualifications of any kind.
//
// Progress points come from finished dives: a daily dive adds its full score; a practice
// dive adds half its score, and practice adds at most PRACTICE_DAILY_CAP points per calendar
// day, so repeating easy practice dives cannot race through the ranks. Each dive counts once.

import {
  CAREER_RANK_MIN_POINTS,
  GRADE_ORDER,
  PRACTICE_CAREER_DAILY_CAP,
  PRACTICE_CAREER_SHARE,
  type TitleId,
} from "../config/rules";
import { TITLES } from "./titles";

export type RankId = TitleId;

export interface Rank {
  id: RankId;
  /** The title in Arabic script (the career rank is always shown in Arabic first). */
  title: string;
  /** The title as written in the interface. */
  label: string;
  /** Progress points needed to hold the rank. */
  threshold: number;
}

export const RANKS: readonly Rank[] = GRADE_ORDER.map((id) => ({
  id,
  title: TITLES[id].ar,
  label: TITLES[id].label,
  threshold: CAREER_RANK_MIN_POINTS[id],
}));

/** Share of a practice dive's score that counts towards rank. */
export const PRACTICE_SHARE = PRACTICE_CAREER_SHARE;
/** Most progress practice dives can add in one calendar day. */
export const PRACTICE_DAILY_CAP = PRACTICE_CAREER_DAILY_CAP;
/** How many dive ids to remember so that none is counted twice. */
const COUNTED_LIMIT = 500;
/** How many recent days of practice totals to keep. */
const DAYS_KEPT = 14;

export interface Progress {
  version: 1;
  points: number;
  /** Ids of the dives already counted, most recent last. */
  counted: string[];
  /** Practice progress added on each recent local date ("2026-12-14"). */
  practiceDays: Record<string, number>;
}

export const EMPTY_PROGRESS: Progress = { version: 1, points: 0, counted: [], practiceDays: {} };

export interface DiveForProgress {
  id: string;
  mode: "daily" | "practice";
  points: number;
  /** When the dive finished (ms since epoch). */
  at: number;
}

export function rankIndex(points: number): number {
  let index = 0;
  RANKS.forEach((rank, i) => {
    if (points >= rank.threshold) index = i;
  });
  return index;
}

export function rankFor(points: number): Rank {
  return RANKS[rankIndex(points)];
}

export function nextRank(points: number): Rank | null {
  return RANKS[rankIndex(points) + 1] ?? null;
}

/** Where the player stands between their rank and the next. */
export function standing(points: number): { rank: Rank; next: Rank | null; into: number; span: number; fraction: number } {
  const rank = rankFor(points);
  const next = nextRank(points);
  if (!next) return { rank, next, into: points - rank.threshold, span: 0, fraction: 1 };
  const span = next.threshold - rank.threshold;
  const into = points - rank.threshold;
  return { rank, next, into, span, fraction: Math.min(1, into / span) };
}

/** The local calendar date of a moment, as "YYYY-MM-DD". */
export function localDateKey(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Adds a finished dive to the progress, returning what it earned. */
export function creditDive(progress: Progress, dive: DiveForProgress): { progress: Progress; gained: number } {
  if (progress.counted.includes(dive.id)) return { progress, gained: 0 };
  const score = Math.max(0, Math.floor(dive.points));
  let gained = score;
  const practiceDays = { ...progress.practiceDays };
  if (dive.mode === "practice") {
    const day = localDateKey(dive.at);
    const used = practiceDays[day] ?? 0;
    gained = Math.max(0, Math.min(Math.floor(score * PRACTICE_SHARE), PRACTICE_DAILY_CAP - used));
    practiceDays[day] = used + gained;
    for (const old of Object.keys(practiceDays).sort().slice(0, -DAYS_KEPT)) delete practiceDays[old];
  }
  return {
    gained,
    progress: {
      version: 1,
      points: progress.points + gained,
      counted: [...progress.counted, dive.id].slice(-COUNTED_LIMIT),
      practiceDays,
    },
  };
}

/** Progress rebuilt from saved dives, oldest first (used once, for players who dived before ranks existed). */
export function progressFromHistory(dives: readonly DiveForProgress[]): Progress {
  return [...dives].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)).reduce((p, dive) => creditDive(p, dive).progress, EMPTY_PROGRESS);
}

export function isProgress(v: unknown): v is Progress {
  if (!v || typeof v !== "object") return false;
  const p = v as Record<string, unknown>;
  return (
    p.version === 1 &&
    typeof p.points === "number" &&
    p.points >= 0 &&
    Array.isArray(p.counted) &&
    p.counted.every((id) => typeof id === "string") &&
    !!p.practiceDays &&
    typeof p.practiceDays === "object" &&
    Object.values(p.practiceDays).every((n) => typeof n === "number")
  );
}
