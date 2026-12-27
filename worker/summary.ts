// The owners' daily summary email: what happened on the site today, sent each evening by the
// Worker's scheduled() handler (worker/index.ts) through Cloudflare Email Routing's send_email
// binding, to the addresses in MAIL_FORWARD_TO (each must be a verified destination address).
// It holds counts and the answers the checker accepted that day (its log, since accepted answers
// are final without review): nothing about any player.

import { diveDate } from "../src/lib/dailyDeal";
import { utcDay, type SqlDatabase } from "./db";
import { dayFigures, diveFigures, retention, visitorTotals, type DayFigures, type DiveFigures, type Retention, type VisitorTotals } from "./visitors";

export interface DailySummary {
  day: string;
  dive: number;
  plays: number;
  /** Easy-mode daily dives finished (counted apart, under the negative dive number). */
  easyPlays: number;
  checks: number;
  newAnswers: { accepted: number; rejected: number; pending: number };
  waiting: { pending: number };
  /** Answers the checker accepted since the last email, oldest first (at most ACCEPTED_LIST). */
  acceptedToday: { question: string; answer: string; level: number | null; note: string | null }[];
  /** How many it accepted since the last email, listed or not. */
  acceptedCount: number;
  groups: { total: number; activeToday: number };
  /** Visitors and players: today so far, yesterday, and everyone since counting began. */
  people: { today: DayFigures; yesterday: DayFigures; totals: VisitorTotals };
  /** Yesterday's daily dive, begun and finished (null when none was counted), and whether new players come back. */
  yesterdayDive: DiveFigures | null;
  comeBack: Retention["overall"];
}

/** How many of the day's accepted answers the email lists. */
export const ACCEPTED_LIST = 100;

export async function gatherSummary(db: SqlDatabase, now: Date, dive: number): Promise<DailySummary> {
  const day = utcDay(now);
  // The 24 hours up to this hour, so each evening's email starts exactly where the last one ended
  // (a calendar day would leave out everything after the email is sent).
  const HOUR = 3_600_000;
  const untilMs = Math.floor(now.getTime() / HOUR) * HOUR;
  const until = new Date(untilMs).toISOString();
  const since = new Date(untilMs - 24 * HOUR).toISOString();
  const first = async <T>(sql: string, ...values: unknown[]) => (await db.prepare(sql).bind(...values).first<T>()) ?? null;
  const plays = await first<{ n: number }>("SELECT COALESCE(SUM(plays), 0) AS n FROM dive_scores WHERE dive = ?", dive);
  const easyPlays = await first<{ n: number }>("SELECT COALESCE(SUM(plays), 0) AS n FROM dive_scores WHERE dive = ?", -dive);
  const usage = await first<{ calls: number }>("SELECT calls FROM checker_usage WHERE day = ?", day);
  const created = await db
    .prepare("SELECT status, COUNT(*) AS n FROM archive_answers WHERE created_at >= ? AND created_at < ? GROUP BY status")
    .bind(since, until)
    .all<{ status: string; n: number }>();
  const count = (statuses: string[]) => created.results.filter((r) => statuses.includes(r.status)).reduce((s, r) => s + Number(r.n), 0);
  const pending = await first<{ n: number }>("SELECT COUNT(*) AS n FROM archive_answers WHERE status = 'pending'");
  // By when they were accepted (updated_at), not first given: a recheck may accept one days later.
  const acceptedCount = await first<{ n: number }>("SELECT COUNT(*) AS n FROM archive_answers WHERE status = 'ai_accepted' AND updated_at >= ? AND updated_at < ?", since, until);
  const accepted = await db
    .prepare(
      "SELECT question_id, COALESCE(canonical, input) AS answer, level, flag_reason FROM archive_answers WHERE status = 'ai_accepted' AND updated_at >= ? AND updated_at < ? ORDER BY updated_at, id LIMIT ?"
    )
    .bind(since, until, ACCEPTED_LIST)
    .all<{ question_id: string; answer: string; level: number | null; flag_reason: string | null }>();
  const groups = await first<{ n: number }>("SELECT COUNT(*) AS n FROM groups");
  const active = await first<{ n: number }>("SELECT COUNT(DISTINCT group_code) AS n FROM group_scores WHERE dive = ?", dive);
  const recent = await dayFigures(db, 2);
  const on = (date: string): DayFigures => recent.find((r) => r.day === date) ?? { day: date, visitors: 0, players: 0, returning: 0 };
  const people = { today: on(diveDate(dive)), yesterday: on(diveDate(dive - 1)), totals: await visitorTotals(db) };
  return {
    day,
    dive,
    plays: Number(plays?.n ?? 0),
    easyPlays: Number(easyPlays?.n ?? 0),
    checks: Number(usage?.calls ?? 0),
    newAnswers: { accepted: count(["ai_accepted", "verified", "alias"]), rejected: count(["ai_rejected", "reviewer_rejected"]), pending: count(["pending"]) },
    waiting: { pending: Number(pending?.n ?? 0) },
    acceptedToday: accepted.results.map((r) => ({ question: r.question_id, answer: r.answer, level: r.level === null ? null : Number(r.level), note: r.flag_reason })),
    acceptedCount: Number(acceptedCount?.n ?? 0),
    groups: { total: Number(groups?.n ?? 0), activeToday: Number(active?.n ?? 0) },
    people,
    yesterdayDive: (await diveFigures(db, 2)).find((d) => d.dive === dive - 1) ?? null,
    comeBack: (await retention(db, dive)).overall,
  };
}

export function formatSummary(s: DailySummary, site = "https://ghawwas-al-ilm.co.uk"): { subject: string; text: string } {
  const toReview = s.waiting.pending;
  const subject = `Ghawwas al-Ilm, Dive #${s.dive}: ${s.plays} ${s.plays === 1 ? "diver" : "divers"}${toReview ? `, ${toReview} to review` : ""}`;
  const figures = (d: DayFigures) => `${d.visitors} visited, ${d.players} played (${d.returning} of them had played on an earlier day)`;
  const { today, yesterday, totals } = s.people;
  const y = s.yesterdayDive;
  const back = (
    [
      ["day1", "the next day"],
      ["day3", "on day 3"],
      ["day7", "on day 7"],
    ] as const
  )
    .filter(([key]) => s.comeBack[key].of > 0)
    .map(([key, when]) => `${s.comeBack[key].back} of ${s.comeBack[key].of} came back ${when}`);
  const text = [
    `Ghawwas al-Ilm, ${s.day} (Dive #${s.dive})`,
    "",
    `Today so far: ${figures(today)}`,
    `Yesterday: ${figures(yesterday)}`,
    ...(totals.since
      ? [`Since ${totals.since}: ${totals.visitors} visitors, ${totals.players} players; ${totals.days2} have played on 2 or more days, ${totals.days3} on 3 or more, ${totals.days7} on 7 or more`]
      : []),
    ...(back.length ? [`New players: ${back.join(", ")}`] : []),
    ...(y ? [`Yesterday's daily dive: ${y.started} began, ${y.finished} finished${y.easyStarted ? `; easy mode: ${y.easyStarted} began, ${y.easyFinished} finished` : ""}`] : []),
    "",
    `Daily dives finished today: ${s.plays}${s.easyPlays ? `, and ${s.easyPlays} in easy mode` : ""}`,
    `Answers checked by the answer checker: ${s.checks}`,
    `New unlisted answers in the last 24 hours: ${s.newAnswers.accepted} accepted, ${s.newAnswers.rejected} rejected, ${s.newAnswers.pending} left for review`,
    "",
    `Waiting on the review page: ${s.waiting.pending} the checker could not decide`,
    toReview ? `Review them at ${site}/review/` : "Nothing waiting.",
    "",
    ...(s.acceptedToday.length
      ? [
          "Accepted by the answer checker in the last 24 hours (final, no review needed):",
          ...s.acceptedToday.map((a) => `- ${a.question}: ${a.answer}${a.level ? ` (level ${a.level})` : ""}${a.note ? `. ${a.note}` : ""}`),
          ...(s.acceptedCount > s.acceptedToday.length ? [`(${s.acceptedToday.length} of ${s.acceptedCount} shown)`] : []),
          "",
        ]
      : []),
    `Friends' groups: ${s.groups.total} in all, ${s.groups.activeToday} with a score today`,
    "",
    "Sent once a day by the site. Counts and accepted answers only: nothing about any player. To stop it, set SUMMARY_EMAIL to \"off\" in wrangler.jsonc and deploy.",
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
