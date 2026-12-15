// The daily dive: one numbered set of seven questions per calendar day, the same for
// every player, chosen deterministically from the bank.
//
// Categories are taken in a fixed scrambled order, seven at a time, so each dive covers
// seven different categories and every category comes round equally often. Within a
// category, questions are dealt from a seeded shuffle and none repeats until all of that
// category's questions have been used.
//
// The sequence depends on the bank: adding questions changes future dives. Once dives are
// served from a database (Supabase in the plan), store each day's question ids instead.

import { QUESTIONS, seededRandom, type CategoryId, type Question } from "./questions";
import { QUESTIONS_PER_GAME } from "./scoring";

const DAY_MS = 86_400_000;
/** Dive #1 is 14 December 2026, by the player's local calendar. */
const EPOCH_DAY = Date.UTC(2026, 11, 14) / DAY_MS;

/** Days since 1 January 1970 by the local calendar (unaffected by daylight saving). */
function localDay(date: Date): number {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

/** The daily dive number for a date, counting from 1. Dates before the first dive give 1. */
export function diveNumberFor(date: Date): number {
  return Math.max(1, localDay(date) - EPOCH_DAY + 1);
}

/** Milliseconds until the next dive opens at local midnight. */
export function msUntilNextDive(date: Date): number {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return Math.max(0, midnight.getTime() - date.getTime());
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

/** The questions of daily dive `diveNumber`, in the order they are asked. */
export function dailyQuestions(
  diveNumber: number,
  pool: readonly Question[] = QUESTIONS,
  count = QUESTIONS_PER_GAME
): Question[] {
  const byCategory = new Map<CategoryId, Question[]>();
  for (const q of pool) byCategory.set(q.category, [...(byCategory.get(q.category) ?? []), q]);
  if (byCategory.size === 0) return [];
  for (const list of byCategory.values()) list.sort((a, b) => a.id.localeCompare(b.id));

  // The seeds keep the working title so the order of daily dives stays stable.
  const categories = seededShuffle([...byCategory.keys()].sort(), "islamic-krillion/categories");
  const n = Math.max(1, Math.floor(diveNumber));
  const picked: Question[] = [];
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
  return seededShuffle(picked, `islamic-krillion/dive/${n}`);
}
