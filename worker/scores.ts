// Daily dive scores, counted anonymously: for each dive, how many players finished with each
// total. The game compares a player's total with these ("deeper than X% of divers today").
//
//   POST /api/dives/<n>/score   { points }  count a finished daily dive (today's or yesterday's)
//   GET  /api/dives/<n>/scores              the counts for a dive that has opened

import { MAX_SCORE } from "../src/lib/scoring";
import type { SqlDatabase } from "./db";

/** [points, plays] pairs, lowest points first. */
export type Histogram = [number, number][];

export interface ScoresDto {
  dive: number;
  plays: number;
  histogram: Histogram;
}

/** A dive total the game can actually produce: 0 to the maximum, in steps of 5. */
export function validPoints(points: unknown): points is number {
  return typeof points === "number" && Number.isInteger(points) && points >= 0 && points <= MAX_SCORE && points % 5 === 0;
}

export async function recordScore(db: SqlDatabase, dive: number, points: number): Promise<void> {
  await db
    .prepare("INSERT INTO dive_scores (dive, points, plays) VALUES (?, ?, 1) ON CONFLICT (dive, points) DO UPDATE SET plays = plays + 1")
    .bind(dive, points)
    .run();
}

export async function scoresFor(db: SqlDatabase, dive: number): Promise<ScoresDto> {
  const { results } = await db
    .prepare("SELECT points, plays FROM dive_scores WHERE dive = ? ORDER BY points")
    .bind(dive)
    .all<{ points: number; plays: number }>();
  const histogram: Histogram = (results ?? []).map((r) => [r.points, r.plays]);
  return { dive, plays: histogram.reduce((sum, [, n]) => sum + n, 0), histogram };
}
