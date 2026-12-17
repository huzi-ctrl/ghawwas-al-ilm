// Friends' groups: a private leaderboard of daily dive totals (routes in api.ts).
//
//   POST /api/groups                    { name, nickname }       make a group and join it
//   POST /api/groups/<code>/join        { nickname }             join with an invite code
//   POST /api/groups/<code>/score       { secret, dive, points } a member's daily dive total
//   POST /api/groups/<code>/leave       { secret }               leave: nickname and scores go
//   GET  /api/groups/<code>?dive=<n>                             the board for a dive
//
// No accounts: the invite code lets anyone see the board and join; a member's secret (kept on
// their device, stored here only as a hash) lets them post their score or leave. Only daily
// dives count, one total per member per dive, and scores older than KEEP_DIVES dives go.

import type { SqlDatabase } from "./db";

/** Letters and digits that cannot be mistaken for one another (no 0/O, 1/I/L). */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 8;
export const MAX_MEMBERS = 50;
/** Scores older than this many dives are deleted. */
export const KEEP_DIVES = 60;
/** Dives counted in the "this week" totals. */
export const WEEK_DIVES = 7;

export const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

export function newCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = random(CODE_LENGTH * 2);
  let code = "";
  for (const b of bytes) {
    if (b >= 248) continue; // 248 = 31 × 8: keeps every letter equally likely
    code += CODE_ALPHABET[b % CODE_ALPHABET.length];
    if (code.length === CODE_LENGTH) return code;
  }
  return newCode(random);
}

/** An invite code as typed: upper case, spaces and dashes removed. */
export function normaliseCode(value: unknown): string {
  return typeof value === "string" ? value.toUpperCase().replace(/[\s-]+/g, "") : "";
}

/** A nickname or group name: printable, single-spaced, 1 to `max` characters; "" when unusable. */
export function cleanName(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

export function newSecret(): string {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function keyOf(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`ghawwas-group|${secret}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface GroupRow {
  code: string;
  name: string;
  created_at: string;
}

export async function findGroup(db: SqlDatabase, code: string): Promise<GroupRow | null> {
  return (await db.prepare("SELECT * FROM groups WHERE code = ?").bind(code).first<GroupRow>()) ?? null;
}

export async function createGroup(db: SqlDatabase, name: string, stamp: string): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    const result = await db.prepare("INSERT OR IGNORE INTO groups (code, name, created_at) VALUES (?, ?, ?)").bind(code, name, stamp).run();
    if ((result.meta?.changes ?? 1) > 0) return code;
  }
  throw new Error("Could not find a free group code.");
}

export type JoinOutcome = { ok: true; secret: string } | { ok: false; reason: "full" | "nickname_taken" };

export async function joinGroup(db: SqlDatabase, code: string, nickname: string, stamp: string): Promise<JoinOutcome> {
  const count = await db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_code = ?").bind(code).first<{ n: number }>();
  if (Number(count?.n ?? 0) >= MAX_MEMBERS) return { ok: false, reason: "full" };
  const taken = await db
    .prepare("SELECT 1 AS x FROM group_members WHERE group_code = ? AND LOWER(nickname) = LOWER(?)")
    .bind(code, nickname)
    .first();
  if (taken) return { ok: false, reason: "nickname_taken" };
  const secret = newSecret();
  await db
    .prepare("INSERT INTO group_members (group_code, member_key, nickname, joined_at) VALUES (?, ?, ?, ?)")
    .bind(code, await keyOf(secret), nickname, stamp)
    .run();
  return { ok: true, secret };
}

export async function isMember(db: SqlDatabase, code: string, secret: unknown): Promise<string | null> {
  if (typeof secret !== "string" || !/^[0-9a-f]{48}$/.test(secret)) return null;
  const key = await keyOf(secret);
  const row = await db.prepare("SELECT member_key FROM group_members WHERE group_code = ? AND member_key = ?").bind(code, key).first();
  return row ? key : null;
}

/** Records a member's total for a dive (the first one sent counts) and forgets old dives. */
export async function recordGroupScore(db: SqlDatabase, code: string, key: string, dive: number, points: number): Promise<void> {
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO group_scores (group_code, member_key, dive, points) VALUES (?, ?, ?, ?)").bind(code, key, dive, points),
    db.prepare("DELETE FROM group_scores WHERE group_code = ? AND dive <= ?").bind(code, dive - KEEP_DIVES),
  ]);
}

export async function leaveGroup(db: SqlDatabase, code: string, key: string): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM group_scores WHERE group_code = ? AND member_key = ?").bind(code, key),
    db.prepare("DELETE FROM group_members WHERE group_code = ? AND member_key = ?").bind(code, key),
  ]);
  const left = await db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_code = ?").bind(code).first<{ n: number }>();
  if (Number(left?.n ?? 0) === 0) await db.prepare("DELETE FROM groups WHERE code = ?").bind(code).run();
}

export interface BoardRow {
  nickname: string;
  /** This dive's total, or null if they have not finished it. */
  points: number | null;
  /** Totals over the last WEEK_DIVES dives up to this one. */
  week: number;
  /** Whether this row is the member asking. */
  you?: boolean;
}

export interface Board {
  code: string;
  name: string;
  dive: number;
  members: BoardRow[];
}

/** The board for a dive: every member with their total for it and for the week, best first. */
export async function boardFor(db: SqlDatabase, group: GroupRow, dive: number, viewerKey: string | null): Promise<Board> {
  const rows = await db
    .prepare(
      `SELECT m.member_key AS key, m.nickname AS nickname,
              MAX(CASE WHEN s.dive = ? THEN s.points END) AS points,
              COALESCE(SUM(CASE WHEN s.dive > ? AND s.dive <= ? THEN s.points END), 0) AS week
         FROM group_members m LEFT JOIN group_scores s ON s.group_code = m.group_code AND s.member_key = m.member_key
        WHERE m.group_code = ?
        GROUP BY m.member_key, m.nickname`
    )
    .bind(dive, dive - WEEK_DIVES, dive, group.code)
    .all<{ key: string; nickname: string; points: number | null; week: number }>();
  const members = rows.results
    .map((r) => ({
      nickname: r.nickname,
      points: r.points === null || r.points === undefined ? null : Number(r.points),
      week: Number(r.week),
      ...(viewerKey && r.key === viewerKey ? { you: true } : {}),
    }))
    .sort((a, b) => (b.points ?? -1) - (a.points ?? -1) || b.week - a.week || a.nickname.localeCompare(b.nickname));
  return { code: group.code, name: group.name, dive, members };
}
