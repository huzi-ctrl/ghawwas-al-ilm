// How the daily dives are dealt from the question bank. Kept free of imports (and of any
// TypeScript that Node cannot strip) so scripts/daily-schedule.mjs can run the same code to
// freeze the schedule into src/data/daily-schedule.json.
//
// Categories are taken in a fixed scrambled order, seven at a time, so each dive covers seven
// different categories and every category comes round equally often. Within a category the
// schedule (dealSchedule) prefers questions not asked yet, then the ones that have waited longest.
// The seven questions of a dive are then asked from the easiest to the hardest (easierFirst).

/** Seeded PRNG (mulberry32) for repeatable selections in tests and shared dives. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 32-bit FNV-1a hash, used to seed shuffles from readable keys. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function seededShuffle<T>(items: readonly T[], key: string): T[] {
  const random = seededRandom(hash(key));
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** What the order of a dive looks at. */
interface Graded {
  difficulty?: "easy" | "medium" | "hard";
  answers?: readonly { level: number; archive?: unknown }[];
}

const DIFFICULTY_ORDER = { easy: 0, medium: 1, hard: 2 };

/** How many of a question's answers most players could give: Layman or Student of Knowledge. */
function commonAnswers(q: Graded): number {
  return (q.answers ?? []).filter((a) => !a.archive && a.level <= 2).length;
}

/**
 * The same questions, easiest first: by the difficulty written in the content files, and within
 * one difficulty the question with more well-known answers first. Ties keep their order.
 */
export function easierFirst<Q extends Graded>(questions: readonly Q[]): Q[] {
  const rank = (q: Q) => DIFFICULTY_ORDER[q.difficulty ?? "medium"];
  return [...questions].sort((a, b) => rank(a) - rank(b) || commonAnswers(b) - commonAnswers(a));
}

/** The first dive asked from easy to hard (2 January 2027); the ones before were already dealt. */
export const EASIER_FIRST_FROM = 20;

/** The questions of daily dive `diveNumber` dealt from `pool`, in the order they are asked. */
export function dealDailyQuestions<Q extends { id: string; category: string } & Graded>(diveNumber: number, pool: readonly Q[], count: number): Q[] {
  const byCategory = new Map<string, Q[]>();
  for (const q of pool) byCategory.set(q.category, [...(byCategory.get(q.category) ?? []), q]);
  if (byCategory.size === 0) return [];
  for (const list of byCategory.values()) list.sort((a, b) => a.id.localeCompare(b.id));

  // The seeds keep the working title so the order of daily dives stays stable.
  const categories = seededShuffle([...byCategory.keys()].sort(), "islamic-krillion/categories");
  const n = Math.max(1, Math.floor(diveNumber));
  const picked: Q[] = [];
  for (let i = 0; i < count; i++) {
    // Position in the endless round of categories; how often this category came up before.
    const position = (n - 1) * count + i;
    const category = categories[position % categories.length];
    const use = Math.floor(position / categories.length);
    const list = byCategory.get(category)!;
    const cycle = Math.floor(use / list.length);
    const deck = seededShuffle(list, `islamic-krillion/${category}/${cycle}`);
    const question = deck[use % list.length];
    if (!picked.includes(question)) picked.push(question);
  }
  const shuffled = seededShuffle(picked, `islamic-krillion/dive/${n}`);
  return n >= EASIER_FIRST_FROM ? easierFirst(shuffled) : shuffled;
}

/** What the scheduler knows of a question already dealt: the last dive that used it. */
type LastUsed = Map<string, number>;

/**
 * Picks the question of a category for dive `n`: one that has never been asked if there is one,
 * otherwise one of the third that has waited longest, so repeats stay as far apart as the
 * category allows without always coming round in the same order.
 */
function pickRested<Q extends { id: string }>(list: readonly Q[], last: LastUsed, n: number): Q | undefined {
  const byAge = [...list].sort((a, b) => (last.get(a.id) ?? 0) - (last.get(b.id) ?? 0) || a.id.localeCompare(b.id));
  const unused = byAge.filter((q) => !last.has(q.id));
  const rested = unused.length ? unused : byAge.slice(0, Math.max(1, Math.floor(byAge.length / 3)));
  return rested[hash(`islamic-krillion/pick/${n}/${rested.length}/${rested[0]?.id ?? ""}`) % rested.length];
}

/**
 * The schedule from dive 1 to `until`. Dives up to `keep` stay as `previous` has them, except
 * that after `today` a question that can no longer be asked is swapped for another of its
 * category. Every dive after `keep` is dealt from the whole pool, so new questions join on their own,
 * and asked from easy to hard.
 */
export function dealSchedule<Q extends { id: string; category: string } & Graded>(
  previous: readonly (readonly string[])[],
  pool: readonly Q[],
  options: { today: number; keep: number; until: number; count: number; categoryOf: (id: string) => string | undefined }
): string[][] {
  const { today, keep, until, count, categoryOf } = options;
  const byCategory = new Map<string, Q[]>();
  for (const q of pool) byCategory.set(q.category, [...(byCategory.get(q.category) ?? []), q]);
  const categories = seededShuffle([...byCategory.keys()].sort(), "islamic-krillion/categories");
  const byId = new Map(pool.map((q) => [q.id, q]));
  const last: LastUsed = new Map();
  const dives: string[][] = [];
  for (let n = 1; n <= until; n++) {
    const existing = previous[n - 1];
    let ids: string[];
    if (n <= today && existing) {
      ids = [...existing];
    } else if (n <= keep && existing?.length === count) {
      ids = [...existing];
      ids.forEach((id, i) => {
        if (byId.has(id)) return;
        const free = (byCategory.get(categoryOf(id) ?? "") ?? pool).filter((q) => !ids.includes(q.id));
        ids[i] = (pickRested(free, last, n) ?? pickRested(pool.filter((q) => !ids.includes(q.id)), last, n))!.id;
      });
    } else {
      ids = [];
      for (let i = 0; i < count; i++) {
        const list = byCategory.get(categories[((n - 1) * count + i) % categories.length])!;
        const q = pickRested(list.filter((x) => !ids.includes(x.id)), last, n);
        if (q) ids.push(q.id);
      }
      ids = easierFirst(seededShuffle(ids, `islamic-krillion/dive/${n}`).map((id) => byId.get(id)!)).map((q) => q.id);
    }
    for (const id of ids) last.set(id, n);
    dives.push(ids);
  }
  return dives;
}

// ── The day ────────────────────────────────────────────────────────────────────────────────
// A new dive opens at midnight UK time (Europe/London), the same moment for every player. The
// website takes the day from its server (worker/daily.ts), never from the player's clock;
// only the offline copy of the game, which has no server, works it out from the device.

/** The time zone whose midnight starts each dive. */
export const DIVE_TIME_ZONE = "Europe/London";

const londonFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: DIVE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** The wall-clock reading in London at an instant. */
function londonWall(ms: number): { y: number; m: number; d: number; h: number; min: number; s: number } {
  const parts: Record<string, number> = {};
  for (const p of londonFormat.formatToParts(new Date(ms))) if (p.type !== "literal") parts[p.type] = Number(p.value);
  return { y: parts.year, m: parts.month, d: parts.day, h: parts.hour, min: parts.minute, s: parts.second };
}

/** Days since 1 January 1970 by the London calendar. */
function londonDay(ms: number): number {
  const w = londonWall(ms);
  return Math.round(Date.UTC(w.y, w.m - 1, w.d) / 86_400_000);
}

/** Dive #1 is 14 December 2026, UK time. */
const EPOCH_DAY = Date.UTC(2026, 11, 14) / 86_400_000;

/** The daily dive number at an instant, counting from 1. Instants before the first dive give 1. */
export function diveNumberAt(ms: number): number {
  return Math.max(1, londonDay(ms) - EPOCH_DAY + 1);
}

/** The daily dive number for a date (see diveNumberAt). */
export function diveNumberFor(date: Date): number {
  return diveNumberAt(date.getTime());
}

/** The London calendar date (YYYY-MM-DD) of dive n. */
export function diveDate(n: number): string {
  return new Date((EPOCH_DAY + n - 1) * 86_400_000).toISOString().slice(0, 10);
}

/**
 * The first dive of the week (Monday to Sunday, by the dive's London date) that holds dive n.
 * Dive 1 is the earliest, so the first week can be short.
 */
export function weekStartDive(n: number): number {
  const weekday = new Date((EPOCH_DAY + n - 1) * 86_400_000).getUTCDay(); // 0 = Sunday
  return Math.max(1, n - ((weekday + 6) % 7));
}

/** When the next dive opens: the next midnight in London, as milliseconds since 1970. */
export function nextDiveAt(ms: number): number {
  const w = londonWall(ms);
  const guess = Date.UTC(w.y, w.m - 1, w.d + 1);
  // London is UTC or UTC+1; the clocks never change at midnight, so one correction is exact.
  const g = londonWall(guess);
  const offset = Date.UTC(g.y, g.m - 1, g.d, g.h, g.min, g.s) - guess;
  return guess - offset;
}
