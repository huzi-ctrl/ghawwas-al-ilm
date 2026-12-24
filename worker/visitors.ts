// Visitors, players and players who come back, counted without identifying anyone.
//
//   POST /api/count   { event: "visit" | "play", days, first }   (src/lib/dayCount.ts sends it)
//
// "People" here are browsers: someone who plays on a phone and a laptop counts twice, and
// clearing the browser's data starts them again.

import type { SqlDatabase } from "./db";

export type CountEvent = "visit" | "play";
/** Higher day counts are kept as this. */
const MAX_DAYS = 1000;

export interface DayFigures {
  day: string;
  /** Browsers that opened the game. */
  visitors: number;
  /** Browsers that began a dive or a Halaqa. */
  players: number;
  /** Players who had also played on an earlier day. */
  returning: number;
}

export interface VisitorTotals {
  /** The first day counted, or null when nothing has been. */
  since: string | null;
  visitors: number;
  players: number;
  /** Players who have played on at least this many different days. */
  days2: number;
  days3: number;
  days7: number;
}

/** A count the game can send, or null. */
export function validCount(body: Record<string, unknown> | null): { event: CountEvent; days: number; first: boolean } | null {
  if (!body || (body.event !== "visit" && body.event !== "play")) return null;
  if (typeof body.days !== "number" || !Number.isInteger(body.days) || body.days < 1 || typeof body.first !== "boolean") return null;
  return { event: body.event, days: Math.min(body.days, MAX_DAYS), first: body.first };
}

export async function recordCount(db: SqlDatabase, day: string, count: { event: CountEvent; days: number; first: boolean }): Promise<void> {
  await db
    .prepare("INSERT INTO day_counts (day, event, days, first, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT (day, event, days, first) DO UPDATE SET n = n + 1")
    .bind(day, count.event, count.days, count.first ? 1 : 0)
    .run();
}

/** The latest days with any count, newest first. */
export async function dayFigures(db: SqlDatabase, limit = 30): Promise<DayFigures[]> {
  const { results } = await db
    .prepare(
      `SELECT day,
              SUM(CASE WHEN event = 'visit' THEN n ELSE 0 END) AS visitors,
              SUM(CASE WHEN event = 'play' THEN n ELSE 0 END) AS players,
              SUM(CASE WHEN event = 'play' AND days >= 2 THEN n ELSE 0 END) AS returning_players
       FROM day_counts GROUP BY day ORDER BY day DESC LIMIT ?`
    )
    .bind(limit)
    .all<{ day: string; visitors: number; players: number; returning_players: number }>();
  return results.map((r) => ({ day: r.day, visitors: Number(r.visitors), players: Number(r.players), returning: Number(r.returning_players) }));
}

/**
 * Everyone counted so far. A browser is counted towards "played on 2 days" once: on its second
 * day, or when first counted if it had already played on more days than that.
 */
export async function visitorTotals(db: SqlDatabase): Promise<VisitorTotals> {
  const reached = (k: number) => `COALESCE(SUM(CASE WHEN event = 'play' AND (days = ${k} OR (first = 1 AND days > ${k})) THEN n ELSE 0 END), 0) AS days${k}`;
  const row = await db
    .prepare(
      `SELECT MIN(day) AS since,
              COALESCE(SUM(CASE WHEN event = 'visit' AND first = 1 THEN n ELSE 0 END), 0) AS visitors,
              COALESCE(SUM(CASE WHEN event = 'play' AND first = 1 THEN n ELSE 0 END), 0) AS players,
              ${reached(2)}, ${reached(3)}, ${reached(7)}
       FROM day_counts`
    )
    .first<{ since: string | null; visitors: number; players: number; days2: number; days3: number; days7: number }>();
  return {
    since: row?.since ?? null,
    visitors: Number(row?.visitors ?? 0),
    players: Number(row?.players ?? 0),
    days2: Number(row?.days2 ?? 0),
    days3: Number(row?.days3 ?? 0),
    days7: Number(row?.days7 ?? 0),
  };
}
