// The owners' daily summary email: what happened on the site today, sent each evening by the
// Worker's scheduled() handler (worker/index.ts) through Cloudflare Email Routing's send_email
// binding, to the addresses in MAIL_FORWARD_TO (each must be a verified destination address).
// It holds counts only: nothing about any player.

import { utcDay, type SqlDatabase } from "./db";

export interface DailySummary {
  day: string;
  dive: number;
  plays: number;
  checks: number;
  newAnswers: { accepted: number; rejected: number; pending: number };
  waiting: { pending: number; flagged: number };
  groups: { total: number; activeToday: number };
}

export async function gatherSummary(db: SqlDatabase, now: Date, dive: number): Promise<DailySummary> {
  const day = utcDay(now);
  const first = async <T>(sql: string, ...values: unknown[]) => (await db.prepare(sql).bind(...values).first<T>()) ?? null;
  const plays = await first<{ n: number }>("SELECT COALESCE(SUM(plays), 0) AS n FROM dive_scores WHERE dive = ?", dive);
  const usage = await first<{ calls: number }>("SELECT calls FROM checker_usage WHERE day = ?", day);
  const created = await db
    .prepare("SELECT status, COUNT(*) AS n FROM archive_answers WHERE substr(created_at, 1, 10) = ? GROUP BY status")
    .bind(day)
    .all<{ status: string; n: number }>();
  const count = (statuses: string[]) => created.results.filter((r) => statuses.includes(r.status)).reduce((s, r) => s + Number(r.n), 0);
  const pending = await first<{ n: number }>("SELECT COUNT(*) AS n FROM archive_answers WHERE status = 'pending'");
  const flagged = await first<{ n: number }>("SELECT COUNT(*) AS n FROM archive_answers WHERE flagged = 1");
  const groups = await first<{ n: number }>("SELECT COUNT(*) AS n FROM groups");
  const active = await first<{ n: number }>("SELECT COUNT(DISTINCT group_code) AS n FROM group_scores WHERE dive = ?", dive);
  return {
    day,
    dive,
    plays: Number(plays?.n ?? 0),
    checks: Number(usage?.calls ?? 0),
    newAnswers: { accepted: count(["ai_accepted", "verified", "alias"]), rejected: count(["ai_rejected", "reviewer_rejected"]), pending: count(["pending"]) },
    waiting: { pending: Number(pending?.n ?? 0), flagged: Number(flagged?.n ?? 0) },
    groups: { total: Number(groups?.n ?? 0), activeToday: Number(active?.n ?? 0) },
  };
}

export function formatSummary(s: DailySummary, site = "https://ghawwas-al-ilm.co.uk"): { subject: string; text: string } {
  const toReview = s.waiting.pending + s.waiting.flagged;
  const subject = `Ghawwas al-Ilm, Dive #${s.dive}: ${s.plays} ${s.plays === 1 ? "diver" : "divers"}${toReview ? `, ${toReview} to review` : ""}`;
  const text = [
    `Ghawwas al-Ilm, ${s.day} (Dive #${s.dive})`,
    "",
    `Daily dives finished today: ${s.plays}`,
    `Answers checked by the answer checker: ${s.checks}`,
    `New unlisted answers: ${s.newAnswers.accepted} accepted, ${s.newAnswers.rejected} rejected, ${s.newAnswers.pending} left for review`,
    "",
    `Waiting on the review page: ${s.waiting.pending} awaiting review, ${s.waiting.flagged} flagged acceptances`,
    toReview ? `Review them at ${site}/review/` : "Nothing waiting.",
    "",
    `Friends' groups: ${s.groups.total} in all, ${s.groups.activeToday} with a score today`,
    "",
    "Sent once a day by the site. Counts only: nothing about any player. To stop it, set SUMMARY_EMAIL to \"off\" in wrangler.jsonc and deploy.",
  ].join("\n");
  return { subject, text };
}

/** A plain-text email as raw MIME, for the send_email binding. */
export function buildMime(from: string, to: string, subject: string, text: string, now: Date, id: string): string {
  const encodedSubject = /^[\x20-\x7e]*$/.test(subject) ? subject : `=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(subject)))}?=`;
  return [
    `From: Ghawwas al-Ilm <${from}>`,
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${id}@${from.split("@")[1]}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    text.replace(/\r?\n/g, "\r\n"),
  ].join("\r\n");
}
