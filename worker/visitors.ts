// Visitors, players and players who come back, counted without identifying anyone.
//
//   POST /api/count   { event: "visit" | "play", days, first, sinceFirst?, sinceLast? }
//                     { event: "start" | "finish", dive, easy }   (src/lib/dayCount.ts sends them)
//
// The browser works out for itself how long ago it first and last played; each number is added to
// its own row (play_returns), so nothing here can be traced through a player's days.
//
// "People" here are browsers: someone who plays on a phone and a laptop counts twice, and
// clearing the browser's data starts them again.

import { diveDate, diveNumberAt } from "../src/lib/dailyDeal";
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

export interface DayCount {
  event: CountEvent;
  days: number;
  first: boolean;
  /** Days since that browser first played, and last played; absent for a first play and from older pages. */
  sinceFirst: number | null;
  sinceLast: number | null;
}
export interface DiveCount {
  event: "start" | "finish";
  dive: number;
  easy: boolean;
}

/** A count the game can send, or null. */
export function validCount(body: Record<string, unknown> | null): DayCount | DiveCount | null {
  if (!body) return null;
  if (body.event === "start" || body.event === "finish") {
    if (typeof body.dive !== "number" || !Number.isInteger(body.dive) || body.dive < 1 || typeof body.easy !== "boolean") return null;
    return { event: body.event, dive: body.dive, easy: body.easy };
  }
  if (body.event !== "visit" && body.event !== "play") return null;
  if (typeof body.days !== "number" || !Number.isInteger(body.days) || body.days < 1 || typeof body.first !== "boolean") return null;
  // How long ago can only be said by a player who has come back.
  const ago = (v: unknown): v is number | undefined => v === undefined || (body.event === "play" && body.first === false && typeof v === "number" && Number.isInteger(v) && v >= 1);
  const { sinceFirst, sinceLast } = body;
  if (!ago(sinceFirst) || !ago(sinceLast)) return null;
  if (sinceFirst !== undefined && (sinceFirst < body.days - 1 || (sinceLast !== undefined && sinceLast > sinceFirst))) return null;
  return {
    event: body.event,
    days: Math.min(body.days, MAX_DAYS),
    first: body.first,
    sinceFirst: sinceFirst === undefined ? null : Math.min(sinceFirst, MAX_DAYS),
    sinceLast: sinceLast === undefined ? null : Math.min(sinceLast, MAX_DAYS),
  };
}

export async function recordCount(db: SqlDatabase, day: string, count: DayCount): Promise<void> {
  await db
    .prepare("INSERT INTO day_counts (day, event, days, first, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT (day, event, days, first) DO UPDATE SET n = n + 1")
    .bind(day, count.event, count.days, count.first ? 1 : 0)
    .run();
  const since = (what: "first" | "second" | "last", days: number) =>
    db.prepare("INSERT INTO play_returns (day, since, days, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, since, days) DO UPDATE SET n = n + 1").bind(day, what, days).run();
  if (count.sinceFirst !== null) await since("first", count.sinceFirst);
  if (count.sinceFirst !== null && count.days === 2) await since("second", count.sinceFirst);
  if (count.sinceLast !== null) await since("last", count.sinceLast);
}

export async function recordDiveCount(db: SqlDatabase, count: DiveCount): Promise<void> {
  await db
    .prepare("INSERT INTO dive_counts (dive, event, n) VALUES (?, ?, 1) ON CONFLICT (dive, event) DO UPDATE SET n = n + 1")
    .bind(count.easy ? -count.dive : count.dive, count.event)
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

/** Daily dives begun and finished on one day's dive; easy mode apart. */
export interface DiveFigures {
  dive: number;
  day: string;
  started: number;
  finished: number;
  easyStarted: number;
  easyFinished: number;
}

/** The latest daily dives with any count, newest first. */
export async function diveFigures(db: SqlDatabase, limit = 30): Promise<DiveFigures[]> {
  const sum = (event: string, sign: string) => `SUM(CASE WHEN event = '${event}' AND dive ${sign} 0 THEN n ELSE 0 END)`;
  const { results } = await db
    .prepare(
      `SELECT ABS(dive) AS number, ${sum("start", ">")} AS started, ${sum("finish", ">")} AS finished,
              ${sum("start", "<")} AS easy_started, ${sum("finish", "<")} AS easy_finished
       FROM dive_counts GROUP BY ABS(dive) ORDER BY ABS(dive) DESC LIMIT ?`
    )
    .bind(limit)
    .all<{ number: number; started: number; finished: number; easy_started: number; easy_finished: number }>();
  return results.map((r) => ({
    dive: Number(r.number),
    day: diveDate(Number(r.number)),
    started: Number(r.started),
    finished: Number(r.finished),
    easyStarted: Number(r.easy_started),
    easyFinished: Number(r.easy_finished),
  }));
}

/** Everyone who first played on one day, and how many of them came back. Null: too early to say. */
export interface Cohort {
  day: string;
  players: number;
  /** Played exactly 1, 3 and 7 days later. */
  day1: number | null;
  day3: number | null;
  day7: number | null;
  /** Played again at least once in the 7 days after. */
  within7: number | null;
}

export interface Retention {
  /** The first day returns were counted, or null when none has been. */
  since: string | null;
  /** By first day of play, newest first. */
  cohorts: Cohort[];
  /** All the cohorts old enough to say, added up. */
  overall: Record<"day1" | "day3" | "day7" | "within7", { of: number; back: number }>;
  /** Day by day, newest first: players back after missing a day or more, and players not seen since that day. */
  days: { day: string; afterBreak: number; notSince: number }[];
}

/**
 * Whether players come back, by the day they first played. Only days from when returns began to be
 * counted, and a figure only once its whole day has passed. `today` is today's daily dive number.
 */
export async function retention(db: SqlDatabase, today: number, limit = 30): Promise<Retention> {
  const overall: Retention["overall"] = { day1: { of: 0, back: 0 }, day3: { of: 0, back: 0 }, day7: { of: 0, back: 0 }, within7: { of: 0, back: 0 } };
  const since = (await db.prepare("SELECT MIN(day) AS since FROM play_returns").first<{ since: string | null }>())?.since ?? null;
  if (!since) return { since, cohorts: [], overall, days: [] };
  const [returns, plays] = await Promise.all([
    db.prepare("SELECT day, since, days, n FROM play_returns").all<{ day: string; since: string; days: number; n: number }>(),
    db
      .prepare("SELECT day, SUM(n) AS players, SUM(CASE WHEN days = 1 AND first = 1 THEN n ELSE 0 END) AS fresh FROM day_counts WHERE event = 'play' AND day >= ? GROUP BY day ORDER BY day DESC")
      .bind(since)
      .all<{ day: string; players: number; fresh: number }>(),
  ]);
  const numberOf = (day: string) => diveNumberAt(Date.parse(`${day}T12:00:00Z`));
  const counted = new Map<string, number>();
  const notedBack = new Map<number, number>();
  const breaks = new Map<string, number>();
  for (const r of returns.results) {
    const [n, days] = [Number(r.n), Number(r.days)];
    counted.set(`${r.since}|${numberOf(r.day)}|${days}`, n);
    if (r.since !== "last") continue;
    const lastPlayed = numberOf(r.day) - days;
    notedBack.set(lastPlayed, (notedBack.get(lastPlayed) ?? 0) + n);
    if (days >= 2) breaks.set(r.day, (breaks.get(r.day) ?? 0) + n);
  }
  const cohorts: Cohort[] = [];
  for (const p of plays.results) {
    const players = Number(p.fresh);
    if (!players) continue;
    const start = numberOf(p.day);
    const after = (k: number, what = "first") => counted.get(`${what}|${start + k}|${k}`) ?? 0;
    const known = (k: number, back: () => number) => (start + k < today ? back() : null);
    const cohort: Cohort = {
      day: p.day,
      players,
      day1: known(1, () => after(1)),
      day3: known(3, () => after(3)),
      day7: known(7, () => after(7)),
      within7: known(7, () => [1, 2, 3, 4, 5, 6, 7].reduce((sum, k) => sum + after(k, "second"), 0)),
    };
    cohorts.push(cohort);
    for (const key of ["day1", "day3", "day7", "within7"] as const) {
      const back = cohort[key];
      if (back === null) continue;
      overall[key].of += players;
      overall[key].back += back;
    }
  }
  return {
    since,
    cohorts: cohorts.slice(0, limit),
    overall,
    days: plays.results.slice(0, limit).map((p) => ({
      day: p.day,
      afterBreak: breaks.get(p.day) ?? 0,
      notSince: Math.max(0, Number(p.players) - (notedBack.get(numberOf(p.day)) ?? 0)),
    })),
  };
}
