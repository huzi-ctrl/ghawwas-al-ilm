// What this device remembers between visits. Storage can be missing or throw (private
// mode, sandboxed frames), so every call degrades to "nothing saved".
//
// The keys keep the prefix of the game's working title ("islamic-krillion") so that dives
// saved before the rename to Ghawwas al-Ilm are still found. Records saved with the old six
// rarity tiers are read as grades (see LEGACY_TIER_GRADE).

import type { CheckInfo, DiveMode, Outcome, RoundResult } from "./game";
import { gradeFromSaved, type GradeId } from "./grades";
import { isProgress, progressFromHistory, type Progress } from "./progression";

const HISTORY_KEY = "islamic-krillion.dives.v2";
const LEGACY_BEST_KEY = "islamic-krillion.best-dives.v1";
const RECENT_KEY = "islamic-krillion.recent-questions.v1";
const PROGRESS_KEY = "islamic-krillion.daily-progress.v1";
const SETTINGS_KEY = "islamic-krillion.settings.v1";
const RANK_PROGRESS_KEY = "islamic-krillion.progress.v1";
const REVIEW_QUEUE_KEY = "islamic-krillion.review-queue.v1";
/** The friends' groups this player is in (src/lib/groups.ts). */
export const GROUPS_KEY = "ghawwas.groups.v1";

/** This browser's count of the days it visited and played, and its first and last (src/lib/dayCount.ts); not part of a backup. */
export const DAY_COUNT_KEY = "ghawwas.days.v1";

/** Every key this game writes (for exporting and importing a player's saved progress). */
export const SAVE_KEYS = [HISTORY_KEY, LEGACY_BEST_KEY, RECENT_KEY, PROGRESS_KEY, SETTINGS_KEY, RANK_PROGRESS_KEY, REVIEW_QUEUE_KEY, GROUPS_KEY] as const;

/** Dives kept for the score chart, and how many of the latest keep their full answers. */
/** Practice dives remembered, and daily dives: these are counted apart, because the daily streak is worked out from them. */
const PRACTICE_LIMIT = 365;
const DAILY_LIMIT = 1100;
const ROUNDS_LIMIT = 30;

export interface DiveRecord {
  /** "daily-12" for daily dive #12, "practice-<finish time>" for practice dives. */
  id: string;
  mode: DiveMode;
  diveNumber: number | null;
  /** When the dive finished (ms since epoch). */
  at: number;
  points: number;
  /** One entry per question: the answer's grade, or null when it scored nothing. */
  grades: (GradeId | null)[];
  questionIds?: string[];
  /** A practice dive replaying this past daily dive (the archive). */
  replayOf?: number;
  /** Full answers, kept for recent dives so their results can be shown again. */
  rounds?: RoundResult[];
  /** An easy-mode dive: kept apart from normal play (own streak; half rank points). */
  easy?: boolean;
}

/** A daily dive that was started but not finished, so a reload can resume it. */
/** An unfinished dive, daily or practice, kept so a reload resumes it. */
export interface DailyProgress {
  /** "practice" for a practice dive (diveNumber is then 0); daily when absent. */
  mode?: "daily" | "practice";
  /** A practice dive replaying this past daily dive. */
  replayOf?: number | null;
  /** Tries not accepted for the current question. */
  unlistedTries?: number;
  diveNumber: number;
  questionIds: string[];
  phase: "preview" | "answering" | "reveal";
  round: number;
  phaseEndsAt: number | null;
  /** The breath was held until then (phaseEndsAt counts the hold): the hold ends on a reload. */
  heldUntil?: number | null;
  startedAt: number;
  results: RoundResult[];
  /** An answer of the current round awaiting review, if any. */
  pendingInput?: string | null;
  /** When the page was left (pagehide): the reload's time is given back, up to RELOAD_GRACE_MS a question. */
  leftAt?: number;
  /** The question whose reload time has been given back so far, and how much. */
  graceRound?: number;
  graceUsedMs?: number;
  /** An easy-mode dive (src/lib/easy.ts). */
  easy?: boolean;
}

export interface Settings {
  sound: boolean;
  scanlines: boolean;
  arabic: boolean;
  /** The interface language; null until the player has chosen (they are asked once). */
  language: "en" | "ar" | "ur" | null;
  /** Easy mode (src/lib/easy.ts): the daily dive and practice switch to their easy versions. */
  easy: boolean;
  /** A new player who has not yet chosen between easy and normal: asked once on the boat (EasyOffer). Absent for everyone else. */
  offerEasy?: boolean;
  /** Counted among the site's visitors and players (src/lib/dayCount.ts); switched off in the Privacy sheet. */
  counted: boolean;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, scanlines: true, arabic: true, language: null, easy: false, counted: true };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: the game still works, it just won't remember.
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const OUTCOMES: readonly Outcome[] = ["accepted", "rejected", "pending", "skipped", "timeout"];
const VERDICTS: readonly CheckInfo["verdict"][] = ["ai_accepted", "ai_rejected", "verified", "reviewer_rejected", "pending", "unavailable"];

function savedCheck(v: unknown): CheckInfo | null {
  if (!isObject(v) || !VERDICTS.includes(v.verdict as CheckInfo["verdict"])) return null;
  const sources = Array.isArray(v.sources)
    ? v.sources.filter((s): s is { title: string; url: string } => isObject(s) && typeof s.title === "string" && typeof s.url === "string")
    : [];
  return {
    verdict: v.verdict as CheckInfo["verdict"],
    reason: typeof v.reason === "string" ? v.reason : null,
    ...(typeof v.reasonAr === "string" ? { reasonAr: v.reasonAr } : {}),
    ...(typeof v.reasonUr === "string" ? { reasonUr: v.reasonUr } : {}),
    sources,
    ref: typeof v.ref === "string" ? v.ref : null,
  };
}

/** A saved round in the current format, converting rounds saved with the old rarity tiers; null if unreadable. */
export function savedRound(v: unknown): RoundResult | null {
  if (!isObject(v) || typeof v.questionId !== "string" || !OUTCOMES.includes(v.outcome as Outcome) || typeof v.points !== "number") {
    return null;
  }
  const grade = gradeFromSaved(v.grade ?? v.tier);
  if ((v.grade ?? v.tier) != null && grade === null) return null;
  return {
    questionId: v.questionId,
    input: typeof v.input === "string" ? v.input : null,
    outcome: v.outcome as Outcome,
    answerId: typeof v.answerId === "string" ? v.answerId : null,
    answerText: typeof v.answerText === "string" ? v.answerText : null,
    ...(typeof v.answerTextUr === "string" ? { answerTextUr: v.answerTextUr } : {}),
    grade,
    points: v.points,
    method: typeof v.method === "string" ? (v.method as RoundResult["method"]) : null,
    nearMiss: isObject(v.nearMiss) ? (v.nearMiss as unknown as RoundResult["nearMiss"]) : null,
    elapsedMs: typeof v.elapsedMs === "number" ? v.elapsedMs : null,
    check: savedCheck(v.check),
  };
}

export function isRoundResult(v: unknown): v is RoundResult {
  return savedRound(v) !== null;
}

function savedGrades(v: unknown): (GradeId | null)[] | null {
  if (!Array.isArray(v)) return null;
  const out = v.map((g) => (g === null ? null : gradeFromSaved(g)));
  return out.every((g, i) => g !== null || v[i] === null) ? out : null;
}

/** A saved dive in the current format (old records keep their points; their tiers become grades). */
function savedDive(v: unknown): DiveRecord | null {
  if (
    !isObject(v) ||
    typeof v.id !== "string" ||
    (v.mode !== "daily" && v.mode !== "practice") ||
    !(v.diveNumber === null || typeof v.diveNumber === "number") ||
    typeof v.at !== "number" ||
    typeof v.points !== "number"
  ) {
    return null;
  }
  const grades = savedGrades(v.grades ?? v.tiers);
  if (!grades) return null;
  let rounds: RoundResult[] | undefined;
  if (v.rounds !== undefined) {
    if (!Array.isArray(v.rounds)) return null;
    const read = v.rounds.map(savedRound);
    if (read.some((r) => r === null)) return null;
    rounds = read as RoundResult[];
  }
  return {
    id: v.id,
    mode: v.mode,
    diveNumber: v.diveNumber as number | null,
    at: v.at,
    points: v.points,
    grades,
    ...(Array.isArray(v.questionIds) ? { questionIds: v.questionIds.filter((id): id is string => typeof id === "string") } : {}),
    ...(Number.isInteger(v.replayOf) && (v.replayOf as number) > 0 ? { replayOf: v.replayOf as number } : {}),
    ...(rounds ? { rounds } : {}),
    ...(v.easy === true ? { easy: true } : {}),
  };
}

/** Version 1 only kept the five best dives; they become practice dives in the history. */
function migrateLegacy(): DiveRecord[] {
  const legacy = read<unknown>(LEGACY_BEST_KEY, []);
  if (!Array.isArray(legacy)) return [];
  return legacy
    .map((d) => (isObject(d) ? savedDive({ ...d, id: `practice-${d.at}`, mode: "practice", diveNumber: null }) : null))
    .filter((d): d is DiveRecord => d !== null);
}

/** Every remembered dive, oldest first. */
export function loadHistory(): DiveRecord[] {
  const stored = read<unknown>(HISTORY_KEY, null);
  if (stored === null) return migrateLegacy().sort((a, b) => a.at - b.at);
  if (!Array.isArray(stored)) return [];
  return stored
    .map(savedDive)
    .filter((d): d is DiveRecord => d !== null)
    .sort((a, b) => a.at - b.at);
}

/** Whether a dive is among the latest of its kind to remember (the list is oldest first). */
function keptDives(dive: DiveRecord, at: number, all: DiveRecord[]): boolean {
  const newer = all.slice(at + 1).filter((d) => d.mode === dive.mode).length;
  return newer < (dive.mode === "daily" ? DAILY_LIMIT : PRACTICE_LIMIT);
}

/** Adds (or replaces) a finished dive and returns the updated history. */
export function recordDive(dive: DiveRecord): DiveRecord[] {
  const history = [...loadHistory().filter((d) => d.id !== dive.id), dive]
    .sort((a, b) => a.at - b.at)
    .filter(keptDives)
    .map((d, i, all) => (i < all.length - ROUNDS_LIMIT && d.rounds ? { ...d, rounds: undefined } : d));
  write(HISTORY_KEY, history);
  return history;
}

export function clearHistory(): void {
  write(HISTORY_KEY, []);
  write(REVIEW_QUEUE_KEY, null);
  write(LEGACY_BEST_KEY, null);
  write(PROGRESS_KEY, null);
  write(RANK_PROGRESS_KEY, null);
  write(RECENT_KEY, null);
  write(DAY_COUNT_KEY, null);
}

/** More than the bank holds, so every question asked is remembered. */
const ASKED_LIMIT = 3000;

/** Each id once, at its latest place. */
const latestOnce = (ids: readonly string[]) => [...new Set([...ids].reverse())].reverse();

/**
 * The questions this device has been asked, longest ago first, so practice can leave them until
 * the rest run out. Dives finished before this list was kept count too.
 */
export function loadAskedQuestionIds(): string[] {
  const stored = read<unknown>(RECENT_KEY, []);
  const listed = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  return latestOnce([...loadHistory().flatMap((d) => d.questionIds ?? []), ...listed]);
}

/** Remembers that a question has just been shown. */
export function markQuestionAsked(id: string): void {
  const asked = loadAskedQuestionIds();
  if (asked.at(-1) === id) return;
  write(RECENT_KEY, latestOnce([...asked, id]).slice(-ASKED_LIMIT));
}

export function loadDailyProgress(): DailyProgress | null {
  const v = read<unknown>(PROGRESS_KEY, null);
  if (
    !isObject(v) ||
    typeof v.diveNumber !== "number" ||
    !Array.isArray(v.questionIds) ||
    !v.questionIds.every((id) => typeof id === "string") ||
    !["preview", "answering", "reveal"].includes(v.phase as string) ||
    typeof v.round !== "number" ||
    !(v.phaseEndsAt === null || typeof v.phaseEndsAt === "number") ||
    typeof v.startedAt !== "number" ||
    !Array.isArray(v.results)
  ) {
    return null;
  }
  const results = v.results.map(savedRound);
  if (results.some((r) => r === null)) return null;
  return {
    diveNumber: v.diveNumber,
    questionIds: v.questionIds as string[],
    phase: v.phase as DailyProgress["phase"],
    round: v.round,
    phaseEndsAt: v.phaseEndsAt as number | null,
    startedAt: v.startedAt,
    results: results as RoundResult[],
    pendingInput: typeof v.pendingInput === "string" ? v.pendingInput : null,
    mode: v.mode === "practice" ? "practice" : "daily",
    replayOf: typeof v.replayOf === "number" && Number.isInteger(v.replayOf) && v.replayOf > 0 ? v.replayOf : null,
    unlistedTries: typeof v.unlistedTries === "number" && v.unlistedTries >= 0 ? Math.floor(v.unlistedTries) : 0,
    ...(typeof v.heldUntil === "number" && Number.isFinite(v.heldUntil) ? { heldUntil: v.heldUntil } : {}),
    // Kept so a reload gives its time back to the breath (they were dropped here at first).
    ...(typeof v.leftAt === "number" && Number.isFinite(v.leftAt) ? { leftAt: v.leftAt } : {}),
    ...(typeof v.graceRound === "number" && Number.isFinite(v.graceRound) ? { graceRound: v.graceRound } : {}),
    ...(typeof v.graceUsedMs === "number" && Number.isFinite(v.graceUsedMs) ? { graceUsedMs: v.graceUsedMs } : {}),
    ...(v.easy === true ? { easy: true } : {}),
  };
}

export function saveDailyProgress(progress: DailyProgress | null): void {
  write(PROGRESS_KEY, progress);
}

export function loadSettings(): Settings {
  const v = read<unknown>(SETTINGS_KEY, null);
  if (!isObject(v)) return DEFAULT_SETTINGS;
  return {
    sound: typeof v.sound === "boolean" ? v.sound : DEFAULT_SETTINGS.sound,
    scanlines: typeof v.scanlines === "boolean" ? v.scanlines : DEFAULT_SETTINGS.scanlines,
    arabic: typeof v.arabic === "boolean" ? v.arabic : DEFAULT_SETTINGS.arabic,
    language: v.language === "en" || v.language === "ar" || v.language === "ur" ? v.language : DEFAULT_SETTINGS.language,
    easy: typeof v.easy === "boolean" ? v.easy : DEFAULT_SETTINGS.easy,
    ...(v.offerEasy === true ? { offerEasy: true } : {}),
    counted: typeof v.counted === "boolean" ? v.counted : DEFAULT_SETTINGS.counted,
  };
}

export function saveSettings(settings: Settings): void {
  write(SETTINGS_KEY, settings);
}

/**
 * Rank progress. Players who dived before ranks existed start from their saved dives
 * (counted under the same rules), and from then on the progress is kept on its own, so it
 * does not shrink when old dives drop out of the history.
 */
export function loadRankProgress(): Progress {
  const stored = read<unknown>(RANK_PROGRESS_KEY, null);
  if (isProgress(stored)) return stored;
  const seeded = progressFromHistory(loadHistory().map((d) => ({ id: d.id, mode: d.mode, points: d.points, at: d.at })));
  write(RANK_PROGRESS_KEY, seeded);
  return seeded;
}

export function saveRankProgress(progress: Progress): void {
  write(RANK_PROGRESS_KEY, progress);
}

// ── Answers awaiting review that could not be sent yet (offline, or no answer checker) ──

export interface QueuedAnswer {
  questionId: string;
  input: string;
  at: number;
}

const QUEUE_LIMIT = 50;

export function loadReviewQueue(): QueuedAnswer[] {
  const v = read<unknown>(REVIEW_QUEUE_KEY, []);
  return Array.isArray(v)
    ? v.filter((q): q is QueuedAnswer => isObject(q) && typeof q.questionId === "string" && typeof q.input === "string" && typeof q.at === "number")
    : [];
}

export function saveReviewQueue(queue: QueuedAnswer[]): void {
  write(REVIEW_QUEUE_KEY, queue.length ? queue.slice(-QUEUE_LIMIT) : null);
}

export function queueForReview(answer: QueuedAnswer): void {
  const queue = loadReviewQueue().filter((q) => !(q.questionId === answer.questionId && q.input === answer.input));
  saveReviewQueue([...queue, answer]);
}

// ── Exporting and importing a player's saved progress (a backup file) ──

export interface SaveFile {
  game: "ghawwas-al-ilm";
  version: 1;
  exportedAt: string;
  data: Record<string, unknown>;
}

/** Everything this device has saved for the game, as a JSON backup the player can download. */
export function exportSave(now = new Date()): SaveFile {
  const data: Record<string, unknown> = {};
  for (const key of SAVE_KEYS) {
    const value = read<unknown>(key, undefined);
    if (value !== undefined) data[key] = value;
  }
  return { game: "ghawwas-al-ilm", version: 1, exportedAt: now.toISOString(), data };
}

/**
 * Restores a backup made by exportSave, replacing what is saved now. Only the game's own keys
 * are written, and each dive is checked as it would be when loaded.
 */
export function importSave(file: unknown): { ok: true; dives: number } | { ok: false; code: "not_backup" | "bad_dives" | "bad_rank"; error: string } {
  if (!isObject(file) || file.game !== "ghawwas-al-ilm" || file.version !== 1 || !isObject(file.data)) {
    return { ok: false, code: "not_backup", error: "This file is not a Ghawwas al-Ilm backup." };
  }
  const data = file.data;
  const history = data[HISTORY_KEY];
  if (history !== undefined && (!Array.isArray(history) || history.some((d) => savedDive(d) === null))) {
    return { ok: false, code: "bad_dives", error: "The dives in this backup could not be read." };
  }
  if (data[RANK_PROGRESS_KEY] !== undefined && !isProgress(data[RANK_PROGRESS_KEY])) {
    return { ok: false, code: "bad_rank", error: "The rank progress in this backup could not be read." };
  }
  for (const key of SAVE_KEYS) write(key, key in data ? data[key] : null);
  return { ok: true, dives: Array.isArray(history) ? history.length : 0 };
}
