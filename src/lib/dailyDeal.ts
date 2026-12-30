// How the daily dives are dealt from the question bank. Kept free of imports (and of any
// TypeScript that Node cannot strip) so scripts/daily-schedule.mjs can run the same code to
// freeze the schedule into src/data/daily-schedule.json.
//
// Each dive covers seven different categories. The schedule (dealSchedule) brings a category round
// as often as its share of the questions, so a small one is not used up sooner than the others.
// Within a category it prefers questions not asked yet, then the ones that have waited longest,
// and keeps questions that nearly ask the same thing (src/lib/lookalikes.ts) some days apart.
// The copy of the game with no server (dealDailyQuestions) takes the categories in turn instead.
// A normal daily dive also has a set mix (DAILY_MIX): two easy questions, three medium, two hard.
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

/** Whether two questions nearly ask the same thing (createLookalikes). */
type Alike<Q> = (a: Q, b: Q) => boolean;

/** Questions that nearly ask the same thing are kept at least this many dives apart when possible. */
export const LOOKALIKE_GAP = 10;

/** A question asked again within this many dives is a close repeat. */
export const CLOSE_REPEAT = 30;

/** The first day after today whose close repeats are swapped: leaves time to merge and deploy. */
const SWAP_REPEATS_AFTER = 2;

/**
 * Picks the question of a category for dive `n`: one that has never been asked if there is one,
 * otherwise one of the eighth that has waited longest, so repeats stay as far apart as the
 * category allows without always coming round in the same order. Among those, one unlike
 * anything asked in the last few dives.
 */
function pickRested<Q extends { id: string }>(list: readonly Q[], last: LastUsed, n: number, recent: readonly Q[], alike: Alike<Q>): Q | undefined {
  const byAge = [...list].sort((a, b) => (last.get(a.id) ?? 0) - (last.get(b.id) ?? 0) || a.id.localeCompare(b.id));
  const unused = byAge.filter((q) => !last.has(q.id));
  const rested = unused.length ? unused : byAge.slice(0, Math.max(1, Math.floor(byAge.length / 8)));
  const distinct = rested.filter((q) => !recent.some((r) => alike(q, r)));
  const from = distinct.length ? distinct : rested;
  return from[hash(`islamic-krillion/pick/${n}/${from.length}/${from[0]?.id ?? ""}`) % from.length];
}

/** How many easy and hard questions a dive has; the rest are medium. */
export interface Mix {
  easy: number;
  hard: number;
}

/**
 * The mix of a normal daily dive of seven. Two easy questions a day, not three: there are about a
 * hundred, so three would bring each one back every month.
 */
export const DAILY_MIX: Mix = { easy: 2, hard: 2 };

type Difficulty = keyof typeof DIFFICULTY_ORDER;
const difficultyOf = (q: Graded): Difficulty => q.difficulty ?? "medium";

/** The questions of one category and one difficulty. */
interface Slot<Q> {
  category: string;
  difficulty: Difficulty;
  questions: Q[];
  /** How many of its questions a dive should have on average, so that all of one difficulty rest equally long. */
  share: number;
  /** How many it is owed: it gains its share every dive and pays one when asked. */
  owed: number;
}

function slotsOf<Q extends { category: string } & Graded>(pool: readonly Q[], count: number, mix: Mix): Slot<Q>[] {
  const perDive = { easy: mix.easy, hard: mix.hard, medium: count - mix.easy - mix.hard };
  const total = { easy: 0, medium: 0, hard: 0 };
  const slots = new Map<string, Slot<Q>>();
  for (const q of pool) {
    const difficulty = difficultyOf(q);
    const key = `${q.category}/${difficulty}`;
    if (!slots.has(key)) slots.set(key, { category: q.category, difficulty, questions: [], share: 0, owed: 0 });
    slots.get(key)!.questions.push(q);
    total[difficulty]++;
  }
  for (const s of slots.values()) s.share = (perDive[s.difficulty] * s.questions.length) / total[s.difficulty];
  return [...slots.keys()].sort().map((key) => slots.get(key)!);
}

/**
 * The slots a dive draws from: the ones owed most that together give the mix from `count`
 * different categories. Null when the questions cannot give it.
 */
function pickSlots<Q>(slots: readonly Slot<Q>[], categories: readonly string[], count: number, mix: Mix): Slot<Q>[] | null {
  // Category by category, the best choice for each number of easy, medium and hard questions so far.
  let best = new Map<string, { owed: number; left: Record<Difficulty, number>; picked: Slot<Q>[] }>();
  best.set("start", { owed: 0, left: { easy: mix.easy, medium: count - mix.easy - mix.hard, hard: mix.hard }, picked: [] });
  for (const category of categories) {
    const next = new Map(best); // this category sits the dive out
    for (const state of best.values()) {
      for (const slot of slots) {
        if (slot.category !== category || state.left[slot.difficulty] === 0) continue;
        const left = { ...state.left, [slot.difficulty]: state.left[slot.difficulty] - 1 };
        const owed = state.owed + slot.owed;
        const key = `${left.easy}/${left.medium}/${left.hard}`;
        if (owed > (next.get(key)?.owed ?? -Infinity) + 1e-9) next.set(key, { owed, left, picked: [...state.picked, slot] });
      }
    }
    best = next;
  }
  return best.get("0/0/0")?.picked ?? null;
}

/**
 * The schedule from dive 1 to `until`. Dives up to `keep` stay as `previous` has them, except
 * that after `today` a question that can no longer be asked is swapped for another of its
 * category, and from two days after today so is a close repeat (CLOSE_REPEAT). Every dive after
 * `keep` is dealt from the whole pool, so new questions join on their own, and asked from easy to hard.
 * With `mix`, every dive dealt has that mix where the questions allow it, and a swap keeps to it.
 */
export function dealSchedule<Q extends { id: string; category: string } & Graded>(
  previous: readonly (readonly string[])[],
  pool: readonly Q[],
  options: {
    today: number;
    keep: number;
    until: number;
    count: number;
    categoryOf: (id: string) => string | undefined;
    alike?: Alike<Q>;
    mix?: Mix;
  }
): string[][] {
  const { today, keep, until, count, categoryOf, alike = () => false, mix } = options;
  const byCategory = new Map<string, Q[]>();
  for (const q of pool) byCategory.set(q.category, [...(byCategory.get(q.category) ?? []), q]);
  const categories = seededShuffle([...byCategory.keys()].sort(), "islamic-krillion/categories");
  const byId = new Map(pool.map((q) => [q.id, q]));
  const last: LastUsed = new Map();
  /** How many questions each category is owed: it gains its share every dive and pays one when asked. */
  const owed = new Map(categories.map((c) => [c, 0]));
  const slots = mix ? slotsOf(pool, count, mix) : [];
  const dives: string[][] = [];
  for (let n = 1; n <= until; n++) {
    const existing = previous[n - 1];
    const recent = dives
      .slice(-(LOOKALIKE_GAP - 1))
      .flat()
      .flatMap((id) => byId.get(id) ?? []);
    for (const c of categories) owed.set(c, owed.get(c)! + Math.min(1, (count * byCategory.get(c)!.length) / pool.length));
    for (const s of slots) s.owed += s.share;
    let ids: string[];
    if (n <= today && existing) {
      ids = [...existing];
    } else if (n <= keep && existing?.length === count) {
      ids = [...existing];
      // Not a question that one of the other kept days already has.
      const taken = new Set(previous.slice(today, keep).flat());
      const canStay = (id: string) =>
        byId.has(id) && !(n >= today + SWAP_REPEATS_AFTER && last.has(id) && n - last.get(id)! < CLOSE_REPEAT);
      ids.forEach((id, i) => {
        if (canStay(id)) return;
        const free = pool.filter((q) => !ids.includes(q.id) && !taken.has(q.id));
        const near = [...recent, ...ids.flatMap((other) => (other !== id && byId.get(other)) || [])];
        const pick = (list: Q[]) => pickRested(list, last, n, near, alike);
        const sameCategory = free.filter((q) => q.category === categoryOf(id));
        let swap: Q | undefined;
        if (mix) {
          // What the other six leave room for, from this category or one the dive does not have yet.
          const others = ids.filter((other) => other !== id);
          const has = (d: Difficulty) => others.filter((other) => byId.has(other) && difficultyOf(byId.get(other)!) === d).length;
          const wanted = has("easy") < mix.easy ? "easy" : has("hard") < mix.hard ? "hard" : "medium";
          const fits = (q: Q) => difficultyOf(q) === wanted;
          const taking = new Set(others.map(categoryOf));
          swap = pick(sameCategory.filter(fits)) ?? pick(free.filter((q) => fits(q) && !taking.has(q.category)));
        }
        swap ??= pick(sameCategory) ?? pick(free);
        if (swap) ids[i] = swap.id;
      });
      if (n >= EASIER_FIRST_FROM && String(ids) !== String(existing)) ids = easierFirst(ids.map((id) => byId.get(id)!)).map((q) => q.id);
    } else {
      const picked: Q[] = [];
      const take = (list: readonly Q[]) => {
        const q = pickRested(list.filter((x) => !picked.includes(x)), last, n, [...recent, ...picked], alike);
        if (q) picked.push(q);
      };
      const chosen = mix && pickSlots(slots, categories, count, mix);
      if (chosen) {
        for (const slot of chosen) take(slot.questions);
      } else {
        const asked = new Set<string>();
        for (let i = 0; i < count; i++) {
          const open = categories.filter((c) => !asked.has(c));
          const category = (open.length ? open : categories).reduce((best, c) => (owed.get(c)! > owed.get(best)! + 1e-9 ? c : best));
          asked.add(category);
          take(byCategory.get(category)!);
        }
      }
      ids = easierFirst(seededShuffle(picked, `islamic-krillion/dive/${n}`)).map((q) => q.id);
    }
    for (const id of ids) {
      last.set(id, n);
      const c = byId.get(id)?.category;
      // Never more than one behind, so days dealt under other rules don't keep a category away for long.
      if (c !== undefined) owed.set(c, Math.max(-1, owed.get(c)! - 1));
      const slot = slots.find((s) => s.questions.some((q) => q.id === id));
      if (slot) slot.owed = Math.max(-1, slot.owed - 1);
    }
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
