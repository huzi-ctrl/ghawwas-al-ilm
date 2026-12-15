// The game's small API, independent of the host. worker/index.ts runs it on Cloudflare
// Workers with a D1 database; the tests run it on Node with SQLite.
//
//   GET  /api/health                 is the answer checker configured, is the database there
//   POST /api/check                  check an answer that is not on a question's list
//   GET  /api/answers?q=id,id        answers accepted since the bank was written, for some questions
//   GET  /api/admin/answers          (reviewer) list archive answers by status
//   POST /api/admin/answers/<id>     (reviewer) verify, reject, or link an answer
//   GET  /api/admin/export           (reviewer) reviewed answers, ready to add to the content files
//   GET  /api/admin/stats            (reviewer) archive and checker usage totals
//
// Nothing here identifies a player: rate limits use a salted hash of the network address that
// changes every day. How players answer is not counted: rarity is fixed (src/lib/rarity.ts).

import { NEW_ANSWER_DEFAULT_LEVEL } from "../src/config/rules";
import type { Question } from "../src/lib/questions";
import { isLevel } from "../src/lib/rarity";
import { editDistance, looseKey, MAX_ANSWER_LENGTH, stopwordSet, tokenize, validateAnswer } from "../src/lib/validation";
import { parseJsonArray, utcDay, type SqlDatabase } from "./db";
import type { Source, Verdict, Verifier } from "./verifier";

export interface Env {
  DB: SqlDatabase;
  ANTHROPIC_API_KEY?: string;
  CHECKER_MODEL?: string;
  CHECKER_EFFORT?: string;
  /** Optional: send checker calls through a gateway (for example Cloudflare AI Gateway) instead of api.anthropic.com. */
  CHECKER_API_URL?: string;
  /** Most answer checks per UTC day, across all players (default 100): the hard cap on what the checker can spend in a day. */
  CHECKER_DAILY_LIMIT?: string;
  /** Most answer checks per player network address per hour (default 20). */
  CHECKER_PER_IP_HOURLY?: string;
  /** Most unlisted answers one network address may send per hour, checked or not (default 60): keeps the archive and D1's daily writes from being flooded. */
  SUBMIT_PER_IP_HOURLY?: string;
  /** "false" turns the answer checker off without removing the key. */
  CHECKER_ENABLED?: string;
  ADMIN_TOKEN?: string;
  HASH_SALT?: string;
}

export interface Deps {
  now: () => Date;
  loadQuestion: (id: string) => Promise<Question | null>;
  verifier: Verifier | null;
}

export type ArchiveStatus = "pending" | "ai_accepted" | "ai_rejected" | "verified" | "reviewer_rejected" | "alias";

/** An archive answer as the game receives it. */
export interface ArchiveAnswerDto {
  id: string;
  text: string;
  textAr: string | null;
  aliases: string[];
  level: number;
  status: "ai_accepted" | "verified";
  reason: string | null;
  sources: Source[];
}

interface ArchiveRow {
  id: number;
  question_id: string;
  input: string;
  status: ArchiveStatus;
  canonical: string | null;
  canonical_ar: string | null;
  aliases: string;
  alias_of: string | null;
  level: number | null;
  reason: string | null;
  sources: string;
  checked_by: string | null;
  attempts: number;
  times_submitted: number;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
  reviewer_note: string | null;
}

const QUESTION_ID = /^[a-z0-9-]{1,80}$/;
const MAX_BODY = 16_384;
/** A pending answer is sent to the checker again at most this often, and at most this many times. */
const RETRY_AFTER_MS = 10 * 60_000;
const MAX_ATTEMPTS = 3;
/** The reason an answer awaiting review carries when nothing more specific is known about it. */
const PENDING_REASON = "Saved for a reviewer to check.";

// ── Responses ──────────────────────────────────────────────────────────────────────────────

const BASE_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
};

function json(body: unknown, status = 200, cache = "no-store"): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, "cache-control": cache } });
}

const problem = (status: number, error: string, message: string) => json({ error, message }, status);

/** The request body as text, or null once it passes `limit` bytes (read in chunks, so a large body is never buffered whole). */
async function readText(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function readJson(request: Request, limit = MAX_BODY): Promise<Record<string, unknown> | null> {
  const text = await readText(request, limit);
  if (text === null) return null;
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** What a player typed: control characters removed, spaces collapsed, at most MAX_ANSWER_LENGTH characters. */
export function cleanInput(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_ANSWER_LENGTH);
}

/** The folded spelling an answer is filed under in the archive. */
export function archiveKey(question: Pick<Question, "stopwords">, text: string): string {
  return looseKey(tokenize(text, stopwordSet(question.stopwords)));
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A daily-changing, salted hash of the caller's network address (never stored in the clear). */
async function callerHash(request: Request, env: Env, now: Date): Promise<string> {
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  return (await sha256(`${env.HASH_SALT ?? "ghawwas"}|${utcDay(now)}|${ip}`)).slice(0, 32);
}

/** Counts one use of a limited action; false when the limit for this window is used up. */
async function allow(db: SqlDatabase, bucket: string, limit: number, windowMs: number, now: number): Promise<boolean> {
  const windowStart = Math.floor(now / windowMs);
  const key = `${bucket}|${windowStart}`;
  await db
    .prepare("INSERT INTO rate_limits (bucket, count, expires_at) VALUES (?, 1, ?) ON CONFLICT (bucket) DO UPDATE SET count = count + 1")
    .bind(key, (windowStart + 1) * windowMs)
    .run();
  const row = await db.prepare("SELECT count FROM rate_limits WHERE bucket = ?").bind(key).first<{ count: number }>();
  return (row?.count ?? 0) <= limit;
}

function numberSetting(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function toDto(row: ArchiveRow): ArchiveAnswerDto {
  return {
    id: `arc-${row.id}`,
    text: row.canonical ?? row.input,
    textAr: row.canonical_ar,
    aliases: parseJsonArray<string>(row.aliases).filter((a) => typeof a === "string"),
    level: isLevel(row.level) ? row.level : NEW_ANSWER_DEFAULT_LEVEL,
    status: row.status === "verified" ? "verified" : "ai_accepted",
    reason: row.reason,
    sources: parseJsonArray<Source>(row.sources),
  };
}

// ── Answer checking ────────────────────────────────────────────────────────────────────────

type CheckReply =
  | { status: "listed"; answerId: string; reason: string | null }
  | { status: "accepted"; answer: ArchiveAnswerDto; verdict: "ai_accepted" | "verified"; cached: boolean }
  | { status: "rejected"; reason: string; verdict: "ai_rejected" | "reviewer_rejected" | "near_miss"; sources: Source[]; cached: boolean }
  | { status: "pending"; reason: string };

async function findByKey(db: SqlDatabase, questionId: string, key: string): Promise<ArchiveRow | null> {
  return db
    .prepare("SELECT a.* FROM archive_keys k JOIN archive_answers a ON a.id = k.answer_id WHERE k.question_id = ? AND k.key = ?")
    .bind(questionId, key)
    .first<ArchiveRow>();
}

async function addKeys(db: SqlDatabase, question: Question, answerId: number, texts: (string | null)[]): Promise<void> {
  const keys = [...new Set(texts.filter((t): t is string => !!t).map((t) => archiveKey(question, t)).filter(Boolean))];
  if (!keys.length) return;
  await db.batch(
    keys.map((key) => db.prepare("INSERT OR IGNORE INTO archive_keys (question_id, key, answer_id) VALUES (?, ?, ?)").bind(question.id, key, answerId))
  );
}

async function insertRow(db: SqlDatabase, row: Omit<ArchiveRow, "id" | "times_submitted" | "reviewed_at" | "reviewer_note">): Promise<number> {
  const result = await db
    .prepare(
      `INSERT INTO archive_answers (question_id, input, status, canonical, canonical_ar, aliases, alias_of, level, reason, sources, checked_by, attempts, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      row.question_id,
      row.input,
      row.status,
      row.canonical,
      row.canonical_ar,
      row.aliases,
      row.alias_of,
      row.level,
      row.reason,
      row.sources,
      row.checked_by,
      row.attempts,
      row.created_at,
      row.updated_at
    )
    .run();
  return result.meta.last_row_id;
}

function replyFor(row: ArchiveRow, cached: boolean): CheckReply {
  switch (row.status) {
    case "alias":
      return { status: "listed", answerId: row.alias_of ?? "", reason: row.reason };
    case "ai_accepted":
    case "verified":
      return { status: "accepted", answer: toDto(row), verdict: row.status, cached };
    case "ai_rejected":
    case "reviewer_rejected":
      return {
        status: "rejected",
        reason: row.reason ?? "Not a correct answer to this question.",
        verdict: row.status,
        sources: parseJsonArray<Source>(row.sources),
        cached,
      };
    default:
      return { status: "pending", reason: row.reason ?? "Saved for a reviewer to check." };
  }
}

/**
 * Reserves one checker call for the day, if the daily limit allows it. The check and the count
 * are one statement, so requests arriving together can never take the day past its limit.
 */
async function reserveCheck(db: SqlDatabase, day: string, limit: number): Promise<boolean> {
  if (limit < 1) return false;
  const result = await db
    .prepare(
      `INSERT INTO checker_usage (day, calls) VALUES (?, 1)
       ON CONFLICT (day) DO UPDATE SET calls = calls + 1 WHERE calls < ?`
    )
    .bind(day, limit)
    .run();
  return result.meta.changes > 0;
}

/** Adds what a reserved checker call used (searches and tokens; the call itself is already counted). */
async function recordUsage(db: SqlDatabase, day: string, verdict: Verdict): Promise<void> {
  await db
    .prepare("UPDATE checker_usage SET searches = searches + ?, input_tokens = input_tokens + ?, output_tokens = output_tokens + ? WHERE day = ?")
    .bind(verdict.usage.searches, verdict.usage.inputTokens, verdict.usage.outputTokens, day)
    .run();
}

/**
 * Whether a player's unlisted answer may be filed as another spelling of the listed answer the
 * checker named. The checker reads text the player wrote, so its word alone is not enough: the
 * spelling must be close to one of the listed answer's own forms, or the checker must have found
 * a source for it in its search. Anything else waits for a reviewer.
 */
function aliasIsSupported(question: Question, answer: Question["answers"][number], input: string, verdict: Verdict): boolean {
  if (verdict.sources.length > 0) return true;
  const stop = stopwordSet(question.stopwords);
  const typed = looseKey(tokenize(input, stop));
  if (!typed) return false;
  for (const form of [answer.text, answer.textAr, ...answer.aliases]) {
    if (!form) continue;
    const listed = looseKey(tokenize(form, stop));
    if (!listed) continue;
    const allowed = Math.max(2, Math.floor(Math.max(listed.length, typed.length) / 3));
    if (editDistance(typed, listed, allowed) <= allowed) return true;
  }
  return false;
}

async function checkAnswer(request: Request, env: Env, deps: Deps): Promise<Response> {
  const body = await readJson(request, 4096);
  if (!body) return problem(400, "bad_request", "Send JSON: {\"questionId\": \"…\", \"answer\": \"…\"}.");
  const questionId = typeof body.questionId === "string" ? body.questionId : "";
  const input = cleanInput(body.answer);
  if (!QUESTION_ID.test(questionId) || !input) return problem(400, "bad_request", "A question id and an answer are needed.");
  const question = await deps.loadQuestion(questionId);
  if (!question || question.retired) return problem(404, "unknown_question", "There is no such question.");

  // 1. The curated list (the game checks this itself; this catches an out-of-date copy).
  const listed = validateAnswer(question, input);
  if (listed.status === "accepted") return json({ status: "listed", answerId: listed.answer.id, reason: null } satisfies CheckReply);
  if (listed.status === "rejected" && listed.nearMiss) {
    return json({ status: "rejected", reason: listed.nearMiss.note, verdict: "near_miss", sources: [], cached: true } satisfies CheckReply);
  }
  const key = archiveKey(question, input);
  if (!key) return json({ status: "rejected", reason: "That is not an answer.", verdict: "near_miss", sources: [], cached: true } satisfies CheckReply);

  const db = env.DB;
  const now = deps.now();
  const stamp = now.toISOString();

  // Every answer from here on is written to the archive, so each network address may send only
  // so many an hour. A refused answer is not lost: the game keeps it on the player's device and
  // sends it again later.
  const caller = await callerHash(request, env, now);
  // Tidy away rate-limit windows that have closed.
  await db.prepare("DELETE FROM rate_limits WHERE expires_at < ?").bind(now.getTime()).run();
  if (!(await allow(db, `submit:${caller}`, numberSetting(env.SUBMIT_PER_IP_HOURLY, 60), 3_600_000, now.getTime()))) {
    return problem(429, "too_many_answers", "Too many answers sent from here this hour. Try again later.");
  }

  // 2. The archive: an answer seen before is answered from what was decided then.
  const existing = await findByKey(db, questionId, key);
  if (existing) {
    await db.prepare("UPDATE archive_answers SET times_submitted = times_submitted + 1 WHERE id = ?").bind(existing.id).run();
    const retry =
      existing.status === "pending" &&
      existing.attempts < MAX_ATTEMPTS &&
      now.getTime() - Date.parse(existing.updated_at) >= RETRY_AFTER_MS &&
      deps.verifier !== null;
    if (!retry) return json(replyFor(existing, true));
  }

  // 3. The answer checker, within its limits.
  /**
   * Keeps the answer awaiting review and tells this player why. `stored` is the reason saved on
   * the row, which every later player who gives the same answer sees: a reason about this
   * player's limits or a passing outage is told to them only, and the row keeps a general one.
   * When the checker was not called, an existing row is left as it was (its retry timer too).
   */
  const savePending = async (reason: string, attempted: boolean, stored = PENDING_REASON): Promise<Response> => {
    if (existing) {
      if (attempted) {
        await db
          .prepare("UPDATE archive_answers SET reason = ?, attempts = attempts + 1, updated_at = ? WHERE id = ?")
          .bind(stored, stamp, existing.id)
          .run();
      }
    } else {
      const id = await insertRow(db, {
        question_id: questionId,
        input,
        status: "pending",
        canonical: null,
        canonical_ar: null,
        aliases: "[]",
        alias_of: null,
        level: null,
        reason: stored,
        sources: "[]",
        checked_by: null,
        attempts: attempted ? 1 : 0,
        created_at: stamp,
        updated_at: stamp,
      });
      await addKeys(db, question, id, [input]);
    }
    return json({ status: "pending", reason } satisfies CheckReply);
  };

  if (!deps.verifier) return savePending(PENDING_REASON, false);
  const perCaller = numberSetting(env.CHECKER_PER_IP_HOURLY, 20);
  if (!(await allow(db, `check:${caller}`, perCaller, 3_600_000, now.getTime()))) {
    return savePending("Too many answers checked from here this hour: saved for a reviewer instead.", false);
  }
  const day = utcDay(now);
  if (!(await reserveCheck(db, day, numberSetting(env.CHECKER_DAILY_LIMIT, 100)))) {
    return savePending("The answer checker has reached today's limit: saved for a reviewer instead.", false);
  }

  let verdict: Verdict;
  try {
    verdict = await deps.verifier.check(question, input);
  } catch {
    return savePending("The answer checker could not be reached: saved for a reviewer instead.", true);
  }
  await recordUsage(db, day, verdict);

  // Another spelling of a listed answer: file the spelling, score the listed answer.
  if (verdict.sameAsListed) {
    const match = validateAnswer(question, verdict.sameAsListed);
    if (match.status === "accepted" && !aliasIsSupported(question, match.answer, input, verdict)) {
      const suggestion = `The checker thinks this is another way of writing ${match.answer.text}: saved for a reviewer to confirm.`;
      return savePending(suggestion, true, suggestion);
    }
    if (match.status === "accepted") {
      const reason = `Another way of writing ${match.answer.text}.`;
      if (existing) {
        await db
          .prepare("UPDATE archive_answers SET status = 'alias', alias_of = ?, reason = ?, checked_by = ?, attempts = attempts + 1, updated_at = ? WHERE id = ?")
          .bind(match.answer.id, reason, verdict.model, stamp, existing.id)
          .run();
      } else {
        const id = await insertRow(db, {
          question_id: questionId,
          input,
          status: "alias",
          canonical: match.answer.text,
          canonical_ar: null,
          aliases: "[]",
          alias_of: match.answer.id,
          level: null,
          reason,
          sources: "[]",
          checked_by: verdict.model,
          attempts: 1,
          created_at: stamp,
          updated_at: stamp,
        });
        await addKeys(db, question, id, [input]);
      }
      return json({ status: "listed", answerId: match.answer.id, reason } satisfies CheckReply);
    }
  }

  if (verdict.verdict === "uncertain") {
    const reason = verdict.reason || "Could not be confirmed: saved for a reviewer.";
    return savePending(reason, true, reason);
  }

  // A correct answer may already be in the archive under its usual name.
  if (verdict.verdict === "correct" && verdict.canonical) {
    const twin = await findByKey(db, questionId, archiveKey(question, verdict.canonical));
    if (twin && (twin.status === "ai_accepted" || twin.status === "verified") && twin.id !== existing?.id) {
      if (existing) await db.prepare("DELETE FROM archive_answers WHERE id = ?").bind(existing.id).run();
      await addKeys(db, question, twin.id, [input]);
      return json(replyFor(twin, true));
    }
  }

  const status: ArchiveStatus = verdict.verdict === "correct" ? "ai_accepted" : "ai_rejected";
  const fields = {
    status,
    canonical: verdict.verdict === "correct" ? (verdict.canonical ?? input) : verdict.canonical,
    canonical_ar: verdict.canonicalAr,
    aliases: JSON.stringify(verdict.aliases),
    level: verdict.verdict === "correct" ? (verdict.familiarity ?? NEW_ANSWER_DEFAULT_LEVEL) : null,
    reason: verdict.reason || (status === "ai_accepted" ? "Accepted by the answer checker." : "Not a correct answer to this question."),
    sources: JSON.stringify(verdict.sources),
  };
  let id: number;
  if (existing) {
    id = existing.id;
    await db
      .prepare(
        "UPDATE archive_answers SET status = ?, canonical = ?, canonical_ar = ?, aliases = ?, level = ?, reason = ?, sources = ?, checked_by = ?, attempts = attempts + 1, updated_at = ? WHERE id = ?"
      )
      .bind(fields.status, fields.canonical, fields.canonical_ar, fields.aliases, fields.level, fields.reason, fields.sources, verdict.model, stamp, id)
      .run();
  } else {
    id = await insertRow(db, {
      question_id: questionId,
      input,
      ...fields,
      alias_of: null,
      checked_by: verdict.model,
      attempts: 1,
      created_at: stamp,
      updated_at: stamp,
    });
  }
  await addKeys(db, question, id, status === "ai_accepted" ? [input, fields.canonical, fields.canonical_ar, ...verdict.aliases] : [input]);
  const row = await db.prepare("SELECT * FROM archive_answers WHERE id = ?").bind(id).first<ArchiveRow>();
  return json(replyFor(row!, false));
}

// ── Answers accepted since the bank was written, for the game ─────────────────────────────

async function answersFor(request: Request, env: Env, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const ids = [...new Set((url.searchParams.get("q") ?? "").split(",").map((s) => s.trim()))].filter((id) => QUESTION_ID.test(id)).slice(0, 10);
  if (!ids.length) return problem(400, "bad_request", "Name up to ten question ids: ?q=id,id");
  const marks = ids.map(() => "?").join(", ");
  const rows = await env.DB.prepare(
    `SELECT * FROM archive_answers WHERE question_id IN (${marks}) AND status IN ('ai_accepted', 'verified') ORDER BY id`
  )
    .bind(...ids)
    .all<ArchiveRow>();
  const out: Record<string, { answers: ArchiveAnswerDto[] }> = {};
  for (const id of ids) out[id] = { answers: [] };
  for (const row of rows.results) out[row.question_id]?.answers.push(toDto(row));
  return json({ day: utcDay(deps.now()), questions: out }, 200, "public, max-age=300");
}

// ── Review (reviewers only) ────────────────────────────────────────────────────────────────

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isReviewer(request: Request, env: Env): boolean {
  const token = env.ADMIN_TOKEN ?? "";
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return token.length >= 16 && sameText(given, token);
}

const STATUSES: ArchiveStatus[] = ["pending", "ai_accepted", "ai_rejected", "verified", "reviewer_rejected", "alias"];

async function listAnswers(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const status = url.searchParams.get("status") ?? "pending";
  if (!STATUSES.includes(status as ArchiveStatus)) return problem(400, "bad_request", `status is one of ${STATUSES.join(", ")}`);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
  const rows = await env.DB.prepare("SELECT * FROM archive_answers WHERE status = ? ORDER BY times_submitted DESC, id LIMIT ? OFFSET ?")
    .bind(status, limit, offset)
    .all<ArchiveRow>();
  return json({
    status,
    answers: rows.results.map((r) => ({ ...r, aliases: parseJsonArray<string>(r.aliases), sources: parseJsonArray<Source>(r.sources) })),
  });
}

async function reviewAnswer(request: Request, env: Env, deps: Deps, id: number): Promise<Response> {
  const body = await readJson(request);
  const action = body?.action;
  const row = await env.DB.prepare("SELECT * FROM archive_answers WHERE id = ?").bind(id).first<ArchiveRow>();
  if (!row) return problem(404, "not_found", "No archive answer with that id.");
  const question = await deps.loadQuestion(row.question_id);
  if (!question) return problem(404, "unknown_question", "Its question no longer exists.");
  const stamp = deps.now().toISOString();
  const note = cleanInput(body?.note) || null;

  if (action === "verify") {
    const canonical = cleanInput(body?.canonical) || row.canonical || row.input;
    const level = isLevel(body?.level) ? body!.level : isLevel(row.level) ? row.level : NEW_ANSWER_DEFAULT_LEVEL;
    const canonicalAr = typeof body?.canonicalAr === "string" ? cleanInput(body.canonicalAr) || null : row.canonical_ar;
    const aliases = Array.isArray(body?.aliases) ? (body!.aliases as unknown[]).map(cleanInput).filter(Boolean).slice(0, 12) : parseJsonArray<string>(row.aliases);
    await env.DB.prepare(
      "UPDATE archive_answers SET status = 'verified', canonical = ?, canonical_ar = ?, aliases = ?, level = ?, alias_of = NULL, reviewed_at = ?, reviewer_note = ?, updated_at = ? WHERE id = ?"
    )
      .bind(canonical, canonicalAr, JSON.stringify(aliases), level, stamp, note, stamp, id)
      .run();
    await addKeys(env.DB, question, id, [row.input, canonical, canonicalAr, ...aliases]);
  } else if (action === "reject") {
    // A rejection's reason is shown to players: keep an earlier rejection's reason, never the
    // "saved for review" or acceptance text the row had before.
    const earlier = row.status === "ai_rejected" || row.status === "reviewer_rejected" ? row.reason : "";
    const reason = cleanInput(body?.reason) || earlier || "Not a correct answer to this question.";
    await env.DB.prepare("UPDATE archive_answers SET status = 'reviewer_rejected', reason = ?, reviewed_at = ?, reviewer_note = ?, updated_at = ? WHERE id = ?")
      .bind(reason, stamp, note, stamp, id)
      .run();
  } else if (action === "alias") {
    const aliasOf = typeof body?.aliasOf === "string" ? body.aliasOf : "";
    const target = question.answers.find((a) => a.id === aliasOf);
    if (!target) return problem(400, "bad_request", "aliasOf must be the id of one of the question's listed answers.");
    await env.DB.prepare(
      "UPDATE archive_answers SET status = 'alias', alias_of = ?, canonical = ?, reason = ?, reviewed_at = ?, reviewer_note = ?, updated_at = ? WHERE id = ?"
    )
      .bind(target.id, target.text, `Another way of writing ${target.text}.`, stamp, note, stamp, id)
      .run();
  } else if (action === "reopen") {
    await env.DB.prepare("UPDATE archive_answers SET status = 'pending', reviewed_at = NULL, reviewer_note = ?, updated_at = ? WHERE id = ?")
      .bind(note, stamp, id)
      .run();
  } else {
    return problem(400, "bad_request", "action is one of verify, reject, alias, reopen.");
  }
  const updated = await env.DB.prepare("SELECT * FROM archive_answers WHERE id = ?").bind(id).first<ArchiveRow>();
  return json({ ok: true, answer: { ...updated, aliases: parseJsonArray<string>(updated!.aliases), sources: parseJsonArray<Source>(updated!.sources) } });
}

async function exportReviewed(env: Env, deps: Deps): Promise<Response> {
  const rows = await env.DB.prepare("SELECT * FROM archive_answers WHERE status IN ('verified', 'reviewer_rejected', 'alias') ORDER BY question_id, id").all<ArchiveRow>();
  const byQuestion: Record<string, { verified: string[]; rejected: string[]; aliases: string[] }> = {};
  for (const r of rows.results) {
    const q = (byQuestion[r.question_id] ??= { verified: [], rejected: [], aliases: [] });
    const sources = parseJsonArray<Source>(r.sources);
    if (r.status === "verified") {
      // A line in the content format: text | Arabic | aliases | note | source
      q.verified.push(
        [r.canonical ?? r.input, r.canonical_ar ?? "", parseJsonArray<string>(r.aliases).join("; "), r.reason ?? "", sources.map((s) => `${s.title} <${s.url}>`).join("; ")].join(" | ")
      );
    } else if (r.status === "reviewer_rejected") {
      q.rejected.push(`${r.input} | ${r.reason ?? ""}`);
    } else {
      q.aliases.push(`${r.input} → ${r.alias_of}`);
    }
  }
  return json({ exportedAt: deps.now().toISOString(), questions: byQuestion });
}

async function stats(env: Env): Promise<Response> {
  const [byStatus, usage] = await Promise.all([
    env.DB.prepare("SELECT status, COUNT(*) AS n FROM archive_answers GROUP BY status").all<{ status: string; n: number }>(),
    env.DB.prepare("SELECT * FROM checker_usage ORDER BY day DESC LIMIT 14").all(),
  ]);
  return json({ archive: Object.fromEntries(byStatus.results.map((r) => [r.status, Number(r.n)])), checkerUsage: usage.results });
}

// ── Routing ────────────────────────────────────────────────────────────────────────────────

export async function handleApi(request: Request, env: Env, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  const method = request.method.toUpperCase();
  try {
    if (path === "/api/health" && method === "GET") {
      let database = false;
      try {
        await env.DB.prepare("SELECT 1 AS ok").first();
        database = true;
      } catch {
        database = false;
      }
      return json({ ok: true, checker: deps.verifier !== null, database, review: !!env.ADMIN_TOKEN });
    }
    if (path === "/api/check" && method === "POST") return await checkAnswer(request, env, deps);
    if (path === "/api/answers" && method === "GET") return await answersFor(request, env, deps);

    if (path.startsWith("/api/admin/")) {
      if (!env.ADMIN_TOKEN) return problem(404, "not_found", "Reviewing is not set up on this site.");
      if (!isReviewer(request, env)) return problem(401, "unauthorised", "A reviewer token is needed.");
      if (path === "/api/admin/answers" && method === "GET") return await listAnswers(request, env);
      const match = /^\/api\/admin\/answers\/(\d{1,12})$/.exec(path);
      if (match && method === "POST") return await reviewAnswer(request, env, deps, Number(match[1]));
      if (path === "/api/admin/export" && method === "GET") return await exportReviewed(env, deps);
      if (path === "/api/admin/stats" && method === "GET") return await stats(env);
    }
    return problem(404, "not_found", "No such API route.");
  } catch (error) {
    console.error("API error", path, error instanceof Error ? error.message : error);
    return problem(500, "server_error", "Something went wrong on the server.");
  }
}
