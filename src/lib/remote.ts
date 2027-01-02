// The game's connection to its API (worker/api.ts), when the site has one. Everything here
// degrades quietly: without the API (offline, the standalone page, a network error) the game
// still runs, and an answer that is not on a question's list waits for review on this device
// instead of being marked wrong.

import { CHECK_TIMEOUT_MS, NEW_ANSWER_DEFAULT_LEVEL } from "../config/rules";
import type { CheckInfo, CheckOutcome } from "./game";
import type { Answer, Question } from "./questions";
import { cleanArabicName, cleanArabicText } from "./arabic";
import { isLevel } from "./rarity";
import { listedAs, validateAnswer } from "./validation";
import { loadReviewQueue, queueForReview, saveReviewQueue } from "./storage";

export interface ArchiveAnswerDto {
  id: string;
  text: string;
  textAr: string | null;
  textUr?: string | null;
  aliases: string[];
  level: number;
  status: "ai_accepted" | "verified";
  reason: string | null;
  /** The checker's reason in Arabic, when it gave one. */
  reasonAr?: string | null;
  reasonUr?: string | null;
  sources: { title: string; url: string }[];
}

export interface Health {
  checker: boolean;
  database: boolean;
  /** Who runs the answer checker (for example "Google's Gemini"), when there is one. */
  checkerService?: string | null;
  /** Whether the checker searches the web. */
  checkerSearches?: boolean | null;
  /** Who runs the backup checker, asked when the main one cannot be reached; null when there is none. */
  checkerBackup?: string | null;
}

let apiBase = "/api";
let fetchImpl: typeof fetch = (...args) => fetch(...args);

/** For tests and other hosts: where the API lives and how to call it. */
export function configureApi(options: { base?: string; fetch?: typeof fetch }): void {
  if (options.base !== undefined) apiBase = options.base;
  if (options.fetch) fetchImpl = options.fetch;
  healthCheck = null;
}

/** The reply's HTTP status (0 when the API could not be reached) and its JSON body, if it was a usable reply. */
async function fetchJson<T>(path: string, init: RequestInit = {}, timeoutMs = 6_000): Promise<{ status: number; body: T | null }> {
  try {
    const response = await fetchImpl(`${apiBase}${path}`, { ...init, signal: init.signal ?? AbortSignal.timeout(timeoutMs) });
    if (!response.ok || !(response.headers.get("content-type") ?? "").includes("application/json")) return { status: response.status, body: null };
    return { status: response.status, body: (await response.json()) as T };
  } catch {
    return { status: 0, body: null };
  }
}

/** Like fetchJson, but an error reply's message is kept too (for showing to the player). */
export async function callApi<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = 6_000
): Promise<{ status: number; body: T | null; message: string | null; error?: string | null }> {
  try {
    const response = await fetchImpl(`${apiBase}${path}`, { ...init, signal: init.signal ?? AbortSignal.timeout(timeoutMs) });
    const isJson = (response.headers.get("content-type") ?? "").includes("application/json");
    const data = isJson ? ((await response.json()) as unknown) : null;
    if (response.ok) return { status: response.status, body: data as T, message: null };
    const field = (name: string) => (data && typeof data === "object" && typeof (data as Record<string, unknown>)[name] === "string" ? ((data as Record<string, string>)[name]) : null);
    // `error` is the server's code for what went wrong (so the game can say it in the player's language).
    return { status: response.status, body: null, message: field("message"), error: field("error") };
  } catch {
    return { status: 0, body: null, message: null };
  }
}

async function getJson<T>(path: string, init: RequestInit = {}, timeoutMs = 6_000): Promise<T | null> {
  return (await fetchJson<T>(path, init, timeoutMs)).body;
}

/** Today's dive from the server's clock (GET /api/today). */
export interface TodayReply {
  dive: number;
  date: string;
  questionIds: string[];
  /** The easy-mode dive of the day (absent from servers older than easy mode). */
  easyQuestionIds?: string[];
  nextAt: string;
  now: string;
}

/** Asks the server which dive is open; null if it could not be reached. */
export async function fetchToday(): Promise<TodayReply | null> {
  const t = await getJson<TodayReply>("/today", { cache: "no-store" });
  return t && Number.isInteger(t.dive) && Array.isArray(t.questionIds) && typeof t.nextAt === "string" ? t : null;
}

/** A dive that has already opened (GET /api/dives/<n>); null if not (yet) available. */
export async function fetchPastDive(n: number): Promise<{ dive: number; date: string; questionIds: string[]; easyQuestionIds?: string[] } | null> {
  const d = await getJson<{ dive: number; date: string; questionIds: string[]; easyQuestionIds?: string[] }>(`/dives/${n}`);
  return d && d.dive === n && Array.isArray(d.questionIds) ? d : null;
}

/** How many players finished a daily dive with each total (GET/POST /api/dives/<n>/score[s]). */
export interface DiveScores {
  dive: number;
  plays: number;
  histogram: [number, number][];
}

const SENT_KEY = "ghawwas.scores-sent.v1";

/** Easy-mode dives are remembered as sent under their number made negative. */
function sentDives(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(SENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

/**
 * Counts this player's finished daily dive once (anonymously: the dive and the total only), and
 * returns everyone's scores for it. Later calls, or a dive already sent, only fetch the scores.
 */
export async function shareDiveScore(dive: number, points: number, send: boolean, easy = false): Promise<DiveScores | null> {
  const sentKey = easy ? -dive : dive;
  const query = easy ? "?easy=1" : "";
  const already = sentDives().includes(sentKey);
  if (send && !already) {
    const { status, body } = await fetchJson<DiveScores & { ok: boolean }>(`/dives/${dive}/score${query}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ points }),
    });
    // Counted (or refused for good): don't send it again from this browser.
    if (status === 200 || status === 400 || status === 409 || status === 429) {
      try {
        localStorage.setItem(SENT_KEY, JSON.stringify([...sentDives(), sentKey].slice(-60)));
      } catch {
        // Storage full or blocked: at worst the score is sent again next time.
      }
    }
    if (body && Array.isArray(body.histogram)) return body;
  }
  const scores = await getJson<DiveScores>(`/dives/${dive}/scores${query}`);
  return scores && Array.isArray(scores.histogram) ? scores : null;
}

let healthCheck: Promise<Health | null> | null = null;

/**
 * Whether this site has the API, its answer checker and its database. A good reply is kept for the
 * page's life; without one the next call asks again (the first try may only have been too slow).
 */
export function apiHealth(): Promise<Health | null> {
  healthCheck ??= getJson<Health & { ok: boolean }>("/health", {}, 4_000).then((h) => {
    if (!h?.ok) {
      healthCheck = null;
      return null;
    }
    return {
      checker: !!h.checker,
      database: !!h.database,
      checkerService: typeof h.checkerService === "string" ? h.checkerService.slice(0, 60) : null,
      checkerSearches: typeof h.checkerSearches === "boolean" ? h.checkerSearches : null,
      checkerBackup: typeof h.checkerBackup === "string" ? h.checkerBackup.slice(0, 60) : null,
    };
  });
  return healthCheck;
}

/** An archive answer in the shape of a curated one, so the matcher and rarity treat it the same. */
export function archiveAnswer(dto: ArchiveAnswerDto): Answer {
  const sources = Array.isArray(dto.sources) ? dto.sources.filter((s) => typeof s?.url === "string" && /^https:\/\//.test(s.url)) : [];
  return {
    id: dto.id,
    text: dto.text,
    textAr: cleanArabicName(dto.textAr),
    ...(cleanArabicName(dto.textUr) ? { textUr: cleanArabicName(dto.textUr) } : {}),
    level: isLevel(dto.level) ? dto.level : NEW_ANSWER_DEFAULT_LEVEL,
    aliases: Array.isArray(dto.aliases) ? dto.aliases.filter((a) => typeof a === "string") : [],
    source: sources[0]?.title ?? null,
    note: dto.reason ?? null,
    archive: { status: dto.status === "verified" ? "verified" : "ai_accepted", sources, reason: dto.reason ?? null, reasonAr: cleanArabicText(dto.reasonAr), reasonUr: cleanArabicText(dto.reasonUr) },
  };
}

/**
 * The question with archive answers added (the same object if there is nothing new). One that names
 * an answer already on the list (listed since, or missed by the checker) is not added again: its
 * other spellings go to the listed answer, so that answer has one entry and one level.
 */
export function withArchiveAnswers(question: Question, dtos: readonly ArchiveAnswerDto[]): Question {
  const known = new Set(question.answers.map((a) => a.id));
  const added: Answer[] = [];
  const spellings = new Map<string, string[]>();
  for (const answer of dtos.filter((d) => !known.has(d.id)).map(archiveAnswer)) {
    // A reviewer who verified it as an answer of its own has settled that the Arabic name is not enough.
    const listed = listedAs(question, answer.text, answer.archive?.status === "verified" ? null : answer.textAr);
    if (!listed) added.push(answer);
    else {
      // Only spellings the list does not know: one may be another answer's name.
      const extra = [answer.text, answer.textAr, answer.textUr, ...answer.aliases].filter((s): s is string => {
        const known = s ? validateAnswer(question, s) : null;
        return known?.status === "rejected" && !known.nearMiss;
      });
      if (extra.length) spellings.set(listed.id, [...(spellings.get(listed.id) ?? []), ...extra]);
    }
  }
  if (!added.length && !spellings.size) return question;
  const answers = question.answers.map((a) => (spellings.has(a.id) ? { ...a, aliases: [...a.aliases, ...spellings.get(a.id)!] } : a));
  return { ...question, answers: [...answers, ...added] };
}

/** The dive's questions that have answers accepted since the bank was written, with those answers added (null without the API). */
export async function loadArchive(questions: readonly Question[]): Promise<Question[] | null> {
  const ids = questions.map((q) => q.id).join(",");
  const reply = await getJson<{ questions: Record<string, { answers: ArchiveAnswerDto[] }> }>(`/answers?q=${encodeURIComponent(ids)}`);
  if (!reply?.questions) return null;
  const augmented: Question[] = [];
  for (const q of questions) {
    const entry = reply.questions[q.id];
    if (!entry) continue;
    const next = withArchiveAnswers(q, entry.answers ?? []);
    if (next !== q) augmented.push(next);
  }
  return augmented;
}

const UNREACHABLE: CheckInfo = {
  verdict: "unavailable",
  reason: "The answer checker could not be reached, so your answer is saved for review.",
  sources: [],
  ref: null,
};

const TOO_MANY: CheckInfo = {
  verdict: "unavailable",
  reason: "Many answers have been sent from your network this hour, so this one is kept on your device and sent for review later.",
  sources: [],
  ref: null,
};

type CheckReply =
  | { status: "listed"; answerId: string; reason: string | null }
  | { status: "accepted"; answer: ArchiveAnswerDto; verdict: "ai_accepted" | "verified" }
  | { status: "rejected"; reason: string; reasonAr?: string | null; reasonUr?: string | null; verdict: string; sources?: { title: string; url: string }[] }
  | { status: "pending"; reason: string; reasonAr?: string | null; reasonUr?: string | null };

/** Sends an answer that is not on the question's list to the answer checker. */
export async function checkAnswerRemotely(question: Question, input: string, signal?: AbortSignal): Promise<CheckOutcome> {
  const { status, body: reply } = await fetchJson<CheckReply>(
    "/check",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId: question.id, answer: input }),
      signal: signal ?? AbortSignal.timeout(CHECK_TIMEOUT_MS),
    },
    CHECK_TIMEOUT_MS
  );
  if (!reply) {
    queueForReview({ questionId: question.id, input, at: Date.now() });
    return { kind: "unverified", check: status === 429 ? TOO_MANY : UNREACHABLE };
  }
  switch (reply.status) {
    case "listed": {
      const answer = question.answers.find((a) => a.id === reply.answerId);
      if (!answer) return { kind: "unverified", check: { ...UNREACHABLE, reason: "Saved for review." } };
      return {
        kind: "accepted",
        answer,
        question,
        check: { verdict: "ai_accepted", reason: reply.reason ?? `Another way of writing ${answer.text}.`, sources: [], ref: null },
      };
    }
    case "accepted": {
      const answer = archiveAnswer(reply.answer);
      const sources = answer.archive?.sources ?? [];
      return {
        kind: "accepted",
        answer,
        question: withArchiveAnswers(question, [reply.answer]),
        check: {
          verdict: reply.verdict === "verified" ? "verified" : "ai_accepted",
          reason: answer.archive?.reason ?? null,
          reasonAr: answer.archive?.reasonAr ?? null,
          reasonUr: answer.archive?.reasonUr ?? null,
          sources,
          ref: answer.id,
        },
      };
    }
    case "rejected":
      return {
        kind: "rejected",
        check: {
          verdict: reply.verdict === "reviewer_rejected" ? "reviewer_rejected" : "ai_rejected",
          reason: reply.reason,
          reasonAr: cleanArabicText(reply.reasonAr),
          reasonUr: cleanArabicText(reply.reasonUr),
          sources: Array.isArray(reply.sources) ? reply.sources : [],
          ref: null,
        },
      };
    default:
      return {
        kind: "unverified",
        check: {
          verdict: "pending",
          reason: reply.reason ?? "Saved for a reviewer to check.",
          reasonAr: cleanArabicText(reply.reasonAr),
          reasonUr: cleanArabicText(reply.reasonUr),
          sources: [],
          ref: null,
        },
      };
  }
}

let sending: Promise<number> | null = null;

/**
 * Sends answers that were saved for review on this device (no checker, or the API was out of
 * reach), a few at a time. Only one batch runs at once, so an answer is never sent twice.
 */
export function sendQueuedAnswers(limit = 5): Promise<number> {
  sending ??= sendBatch(limit).finally(() => {
    sending = null;
  });
  return sending;
}

async function sendBatch(limit: number): Promise<number> {
  let sent = 0;
  for (const item of loadReviewQueue().slice(0, limit)) {
    const { body: reply, error } = await callApi<CheckReply>("/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionId: item.questionId, answer: item.input }),
    });
    // Refused for good (its question has been retired, or the site cannot read it): dropped, so it
    // does not hold up the answers behind it. Anything else (offline, busy, a limit) is tried later.
    const refused = error === "unknown_question" || error === "bad_request";
    if (!reply && !refused) break;
    // Re-read the queue: answers may have been added while this one was being sent.
    saveReviewQueue(loadReviewQueue().filter((q) => !(q.questionId === item.questionId && q.input === item.input)));
    if (reply) sent++;
  }
  return sent;
}


/** What the game may count (src/lib/dayCount.ts): numbers only, nothing that says whose they are. */
export type CountBody =
  | { event: "visit" | "play"; days: number; first: boolean; sinceFirst?: number; sinceLast?: number }
  | { event: "start" | "finish"; dive: number; easy: boolean };

/** Sends one count; whether the site took it. */
export async function sendCount(count: CountBody): Promise<boolean> {
  const reply = await getJson<{ ok: boolean }>("/count", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(count),
    keepalive: true,
  });
  return reply?.ok === true;
}

// ── Errors in the game, reported to the site's log ─────────────────────────────────────────

/** Most error reports one page load sends, so a loop that keeps failing cannot flood the API. */
const MAX_ERROR_REPORTS = 5;
let reporting = false;
const reported = new Set<string>();

/** Sends one error to the site's log (POST /api/client-error): its message, stack and the page's path, nothing the player typed. */
export function reportError(error: unknown): void {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "Unknown error";
  const stack = error instanceof Error ? (error.stack ?? null) : null;
  if (reported.size >= MAX_ERROR_REPORTS || reported.has(message)) return;
  reported.add(message);
  void getJson("/client-error", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: message.slice(0, 500), stack: stack?.slice(0, 2000) ?? null, page: globalThis.location?.pathname ?? null }),
  });
}

/** Reports the page's uncaught errors from now on (once the site's API is known to be there). */
export function installErrorReporting(target: Pick<Window, "addEventListener"> = window): void {
  if (reporting) return;
  reporting = true;
  target.addEventListener("error", (event) => reportError((event as ErrorEvent).error ?? (event as ErrorEvent).message));
  target.addEventListener("unhandledrejection", (event) => reportError((event as PromiseRejectionEvent).reason));
}
