// Counts this browser as a visitor, and as a player, at most once a day each (POST /api/count,
// worker/visitors.ts). The browser keeps its own tally of days; the site is told only "a visit" or
// "a dive" and which day of the tally this is, never anything that says whose it is.

import { diveNumberAt } from "./dailyDeal";
import { sendDayCount } from "./remote";
import { DAY_COUNT_KEY, loadHistory } from "./storage";

export type CountEvent = "visit" | "play";

interface Tally {
  /** The daily dive number of the last day counted. */
  last: number;
  /** How many different days have been counted. */
  days: number;
}

function loadTallies(): Partial<Record<CountEvent, Tally>> {
  try {
    const v = JSON.parse(localStorage.getItem(DAY_COUNT_KEY) ?? "{}") as Record<string, Tally> | null;
    const out: Partial<Record<CountEvent, Tally>> = {};
    for (const event of ["visit", "play"] as const) {
      const t = v?.[event];
      if (t && Number.isInteger(t.last) && Number.isInteger(t.days) && t.days >= 1) out[event] = { last: t.last, days: t.days };
    }
    return out;
  } catch {
    return {};
  }
}

/** What to send for `event` on day `today`; null if that day is already counted. */
export function nextCount(event: CountEvent, today: number): { days: number; first: boolean } | null {
  const tally = loadTallies()[event];
  if (tally) return tally.last === today ? null : { days: tally.days + 1, first: false };
  // Someone who played before days were counted is not new: start from their saved dives.
  const earlier = new Set(loadHistory().map((d) => diveNumberAt(d.at)).filter((n) => n < today));
  return { days: earlier.size + 1, first: true };
}

/** Counts tried since the page loaded, so one that fails is tried again only on the next load. */
const tried = new Set<string>();

/** Counts today's visit or play once. `today` is the daily dive number by the server's clock. */
export async function countDay(event: CountEvent, today: number): Promise<void> {
  const key = `${event}|${today}`;
  if (today < 1 || tried.has(key)) return;
  tried.add(key);
  // Browsers that ask sites not to share data about them (Global Privacy Control) are left out.
  if ((globalThis.navigator as { globalPrivacyControl?: boolean } | undefined)?.globalPrivacyControl) return;
  const next = nextCount(event, today);
  if (!next || !(await sendDayCount(event, next.days, next.first))) return;
  try {
    localStorage.setItem(DAY_COUNT_KEY, JSON.stringify({ ...loadTallies(), [event]: { last: today, days: next.days } }));
  } catch {
    // Storage unavailable: this browser counts as new each time.
  }
}
