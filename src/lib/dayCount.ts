// Counts this browser as a visitor, and as a player, at most once a day each, and its daily dives
// as begun and finished (POST /api/count, worker/visitors.ts). The browser keeps its own first and
// last day of play; the site is told only which day of the tally this is and how many days ago
// those were, never anything that says whose it is. There is no player id, on purpose: UK rules
// let a site count its use without asking first only if it does not follow individual visitors
// and offers a way to say no (Privacy sheet, `settings.counted`).

import { diveNumberAt } from "./dailyDeal";
import { sendCount } from "./remote";
import { DAY_COUNT_KEY, loadHistory, loadSettings } from "./storage";

export type CountEvent = "visit" | "play";
export type DiveStep = "start" | "finish";

interface Tally {
  /** The daily dive number of the last day counted. */
  last: number;
  /** How many different days have been counted. */
  days: number;
  /** The first day played, when known (not for someone who played before this was kept). */
  first?: number;
}

/** A daily dive counted as begun (or finished too). */
interface CountedDive {
  dive: number;
  easy: boolean;
  step: DiveStep;
}

interface Saved {
  visit?: Tally;
  play?: Tally;
  dives: CountedDive[];
}

function load(): Saved {
  const out: Saved = { dives: [] };
  try {
    const v = JSON.parse(localStorage.getItem(DAY_COUNT_KEY) ?? "{}") as (Partial<Record<CountEvent, Tally>> & { dives?: unknown }) | null;
    for (const event of ["visit", "play"] as const) {
      const t = v?.[event];
      if (!t || !Number.isInteger(t.last) || !Number.isInteger(t.days) || t.days < 1) continue;
      out[event] = { last: t.last, days: t.days, ...(Number.isInteger(t.first) ? { first: t.first } : {}) };
    }
    if (Array.isArray(v?.dives)) {
      out.dives = (v.dives as (CountedDive | null)[])
        .filter((d): d is CountedDive => !!d && Number.isInteger(d.dive) && (d.step === "start" || d.step === "finish"))
        .map((d) => ({ dive: d.dive, easy: d.easy === true, step: d.step }));
    }
  } catch {
    // Unreadable: as if nothing had been counted.
  }
  return out;
}

function save(patch: Partial<Saved>): void {
  // Switched off while the count was on its way: keep nothing.
  if (!mayCount()) return;
  try {
    localStorage.setItem(DAY_COUNT_KEY, JSON.stringify({ ...load(), ...patch }));
  } catch {
    // Storage unavailable: this browser counts as new each time.
  }
}

/** Not when the player has switched counting off, nor when the browser asks sites not to share data (Global Privacy Control). */
function mayCount(): boolean {
  if ((globalThis.navigator as { globalPrivacyControl?: boolean } | undefined)?.globalPrivacyControl) return false;
  return loadSettings().counted;
}

/** The first day in a tally; one from before first days were kept still tells it if it has a single day. */
const firstDay = (tally: Tally | undefined) => tally?.first ?? (tally?.days === 1 ? tally.last : undefined);

export interface DayCount {
  days: number;
  first: boolean;
  /** For a player who has come back: days since they first played (when known) and last played. */
  sinceFirst?: number;
  sinceLast?: number;
}

/** What to send for `event` on day `today`; null if that day is already counted. */
export function nextCount(event: CountEvent, today: number): DayCount | null {
  const tally = load()[event];
  if (tally) {
    if (tally.last === today) return null;
    const count = { days: tally.days + 1, first: false };
    if (event === "visit" || tally.last > today) return count;
    const first = firstDay(tally);
    return { ...count, ...(first !== undefined && first <= tally.last ? { sinceFirst: today - first } : {}), sinceLast: today - tally.last };
  }
  // Someone who played before days were counted is not new: start from their saved dives.
  const earlier = new Set(loadHistory().map((d) => diveNumberAt(d.at)).filter((n) => n < today));
  return { days: earlier.size + 1, first: true };
}

/** Counts tried since the page loaded, so one that fails is tried again only on the next load. */
const tried = new Set<string>();

/** Counts today's visit or play once. `today` is the daily dive number by the server's clock. */
export async function countDay(event: CountEvent, today: number): Promise<void> {
  const key = `${event}|${today}`;
  if (today < 1 || tried.has(key) || !mayCount()) return;
  tried.add(key);
  const next = nextCount(event, today);
  if (!next || !(await sendCount({ event, ...next }))) return;
  const first = event === "play" ? (next.days === 1 ? today : firstDay(load().play)) : undefined;
  save({ [event]: { last: today, days: next.days, ...(first !== undefined ? { first } : {}) } });
}

/**
 * Counts a daily dive once as begun and once as finished. A finish counts only after its start
 * was counted, so finishes never outnumber starts.
 */
export async function countDive(step: DiveStep, dive: number, easy: boolean): Promise<void> {
  const same = (d: CountedDive) => d.dive === dive && d.easy === easy;
  const key = `${step}|${dive}|${easy}`;
  if (dive < 1 || tried.has(key) || !mayCount()) return;
  const counted = load().dives.find(same)?.step;
  if (step === "start" ? counted !== undefined : counted !== "start") return;
  tried.add(key);
  if (!(await sendCount({ event: step, dive, easy }))) return;
  // Only today's dive and yesterday's (finished after midnight) can still be counted.
  save({ dives: [...load().dives.filter((d) => !same(d) && d.dive >= dive - 1), { dive, easy, step }] });
}

/** Forgets this browser's tally, when the player switches counting off. */
export function forgetCounts(): void {
  try {
    localStorage.removeItem(DAY_COUNT_KEY);
  } catch {
    // Storage unavailable: nothing was kept.
  }
}
