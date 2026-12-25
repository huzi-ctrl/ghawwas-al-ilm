// A name typed exactly right is not a misspelling of another. "Zambia" is one letter from "The Gambia"
// and al-Tabari one from al-Tabarsi, so the rule for typing slips in validation.ts would count them as
// those answers, often rare ones. This works out, for each question, the names in the rest of the bank
// that the rule would mistake for one of its answers. The site build writes them into the question
// (`others`), and validateAnswer then leaves them to the answer checker like any answer not listed.
// So are the question's own words: "Qur'an" is one letter from marjan (coral).
//
// The Urdu names are worked out apart ("زیمبیا" beside گیمبیا), once the questions have their Urdu, and
// go with the Urdu (`othersUr`), so only the players who chose it download them.

import type { Answer, CategoryId, Question } from "./questions";
import { allowedEdits, indexQuestion, looseKey, slipKeys, tokenize, urduWords, validateAnswer } from "./validation";

/** Names a player might type in a question of this category also come from these categories. */
const NEIGHBOURS: Partial<Record<CategoryId, readonly CategoryId[]>> = {
  sahabah: ["scholars", "prophets"],
  scholars: ["sahabah", "hadith", "history"],
  history: ["geography", "scholars", "sahabah"],
  geography: ["history"],
  prophets: ["sahabah", "geography", "quran"],
  hadith: ["scholars", "sahabah"],
  quran: ["prophets", "scholars"],
};

const ARABIC = /[؀-ۿ]/;
const NONE = new Set<string>();
/** The most edits allowedEdits gives, for the longest names. */
const MOST_EDITS = 3;

/** An Arabic name without long vowels, hamzas and plural endings: جبل and جبال are one word here. */
function skeleton(text: string | null): string {
  if (!text) return "";
  return tokenize(text)
    .map((word) => word.replace(/(ات|ون|ين|ان)$/, "").replace(/[اويهةءأإآى]/g, ""))
    .join(" ")
    .trim();
}

/** A folded name without a plural "s": "Camel" and "Camels" are one word here. */
const stem = (text: string) =>
  tokenize(text)
    .map((word) => looseKey([word]).replace(/(as|s|i)$/, ""))
    .join("");

interface Thing {
  question: string;
  id: string;
  spellings: Set<string>;
  stems: Set<string>;
  skeleton: string;
}

/** One folded spelling, and everything in a category that goes by it. */
interface Name {
  form: string;
  tokens: string[];
  /** The tokens folded, one by one, as looseKey folds them. */
  folded: string[];
  loose: string;
  arabic: boolean;
  things: Thing[];
}

/** The names an answer goes by in English and Arabic, or in Urdu. */
const formsOf = (a: Answer, urdu: boolean) => (urdu ? [a.textUr, ...(a.aliasesUr ?? [])] : [a.text, a.textAr, ...a.aliases]).filter((f): f is string => !!f);

function thingOf(question: string, a: Answer): Thing {
  const forms = [...formsOf(a, false), ...formsOf(a, true)];
  return {
    question,
    id: a.id,
    spellings: new Set(forms.map((f) => looseKey(tokenize(f)))),
    stems: new Set(forms.map(stem)),
    skeleton: skeleton(a.textAr),
  };
}

const shares = (a: Set<string>, b: Set<string>) => [...a].some((x) => b.has(x));

/** The same person, place, book or word, listed twice in the bank under slightly different names. */
function sameThing(a: Thing, b: Thing): boolean {
  return a.id === b.id || shares(a.spellings, b.spellings) || shares(a.stems, b.stems) || (a.skeleton !== "" && a.skeleton === b.skeleton);
}

/** Which letters a name has, as bits, to rule out most pairs of names quickly. */
function letterBits(name: string): number {
  let bits = 0;
  for (let i = 0; i < name.length; i++) bits |= 1 << name.charCodeAt(i) % 31;
  return bits;
}

/** Whether at most `max` bits are set. */
function fewBits(n: number, max: number): boolean {
  let rest = n;
  for (let i = 0; i < max && rest; i++) rest &= rest - 1;
  return rest === 0;
}

/** A question's names by script and length, so that a name is compared only with those of about its length. */
class Targets {
  private readonly buckets = new Map<number, { loose: string; max: number; letters: number }[]>();

  constructor(names: Iterable<string>) {
    for (const loose of names) {
      const max = allowedEdits(loose);
      if (max === 0) continue;
      const key = loose.length * 2 + (ARABIC.test(loose) ? 1 : 0);
      const bucket = this.buckets.get(key);
      const target = { loose, max, letters: letterBits(loose) };
      if (bucket) bucket.push(target);
      else this.buckets.set(key, [target]);
    }
  }

  /** Whether the name is within the edits allowed for one of the question's names. */
  near(name: string, arabic: boolean): boolean {
    const letters = letterBits(name);
    for (let gap = -MOST_EDITS; gap <= MOST_EDITS; gap++) {
      const bucket = this.buckets.get((name.length + gap) * 2 + (arabic ? 1 : 0));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const t = bucket[i];
        if (Math.abs(gap) > t.max || !fewBits(t.letters & ~letters, t.max) || !fewBits(letters & ~t.letters, t.max)) continue;
        if (within(name, t.loose, t.max)) return true;
      }
    }
    return false;
  }
}

const row0 = new Uint8Array(512);
const row1 = new Uint8Array(512);
const row2 = new Uint8Array(512);

/** Whether two names are within `max` edits, counted as editDistance does, without its allocations. */
function within(first: string, second: string, max: number): boolean {
  if (Math.abs(first.length - second.length) > max) return false;
  let start = 0;
  let endA = first.length;
  let endB = second.length;
  while (start < endA && start < endB && first.charCodeAt(start) === second.charCodeAt(start)) start++;
  while (endA > start && endB > start && first.charCodeAt(endA - 1) === second.charCodeAt(endB - 1)) {
    endA--;
    endB--;
  }
  // With one edit left to make, only a letter, or two swapped ones, can still differ.
  if (max === 1 && (endA - start > 2 || endB - start > 2)) return false;
  const a = first.slice(start, endA);
  const b = second.slice(start, endB);
  if (!a || !b) return a.length + b.length <= max;
  let before = row0;
  let last = row1;
  let row = row2;
  for (let j = 0; j <= b.length; j++) last[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const from = Math.max(1, i - max);
    const to = Math.min(b.length, i + max);
    row[0] = i;
    if (from > 1) row[from - 1] = 255;
    let least = row[0];
    if (from > 1) least = 255;
    const c = a.charCodeAt(i - 1);
    for (let j = from; j <= to; j++) {
      let v = last[j - 1] + (c === b.charCodeAt(j - 1) ? 0 : 1);
      if (j < i + max && last[j] + 1 < v) v = last[j] + 1;
      if (row[j - 1] + 1 < v) v = row[j - 1] + 1;
      if (i > 1 && j > 1 && c === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1) && before[j - 2] + 1 < v) v = before[j - 2] + 1;
      row[j] = v;
      if (v < least) least = v;
    }
    if (least > max) return false;
    if (to < b.length) row[to + 1] = 255;
    [before, last, row] = [last, row, before];
  }
  return last[b.length] <= max;
}

/** The words of a question, one to four at a time, as a player might copy them. */
export function printedWords(prompt: string | null | undefined): string[] {
  const out = new Set<string>();
  for (const part of (prompt ?? "").split(/[,،.۔:;؛()…]|\s-\s/)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      for (let n = 1; n <= 4 && i + n <= words.length; n++) out.add(words.slice(i, i + n).join(" "));
    }
  }
  return [...out];
}

/**
 * For each question, the folded names of other things that would pass as a typing slip of its answers:
 * the English and Arabic names, or with `urdu` the Urdu ones (of questions that have their Urdu).
 */
export function namesOfOthers(questions: readonly Question[], urdu = false): Map<string, string[]> {
  const byCategory = new Map<CategoryId, Map<string, Name>>();
  for (const q of questions) {
    if (q.retired) continue;
    let names = byCategory.get(q.category);
    if (!names) byCategory.set(q.category, (names = new Map()));
    for (const a of q.answers) {
      if (a.from) continue;
      const thing = thingOf(q.id, a);
      for (const form of formsOf(a, urdu)) {
        const tokens = urdu ? urduWords(form, NONE) : tokenize(form);
        const folded = tokens.map((t) => looseKey([t]));
        const key = folded.join(" ");
        const name = names.get(key);
        if (name) name.things.push(thing);
        else names.set(key, { form, tokens, folded, loose: folded.join(""), arabic: ARABIC.test(form), things: [thing] });
      }
    }
  }

  const out = new Map<string, string[]>();
  for (const q of questions) {
    if (q.retired || q.strictSpelling) continue;
    const index = indexQuestion(q);
    if (urdu && !index.urdu) continue;
    const entries = index.answers;
    const stopwords = urdu && index.urdu ? index.urdu.stopwords : index.stopwords;
    const listed = new Set(entries.map((e) => e.loose));
    const targets = new Targets(listed);
    const found = new Set<string>();
    const add = (typed: string) => {
      for (const key of slipKeys(q, typed)) if (key.length >= 4 && !listed.has(key)) found.add(key);
    };
    for (const category of [q.category, ...(NEIGHBOURS[q.category] ?? [])]) {
      for (const name of byCategory.get(category)?.values() ?? []) {
        const loose = name.tokens.some((t) => stopwords.has(t)) ? name.folded.filter((_, i) => !stopwords.has(name.tokens[i])).join("") : name.loose;
        if (loose.length < 4 || listed.has(loose) || found.has(loose) || !targets.near(loose, name.arabic)) continue;
        const result = validateAnswer(q, name.form);
        if (result.status !== "accepted" || result.method !== "close") continue;
        const taken = thingOf(q.id, result.answer);
        if (!name.things.some((thing) => sameThing(thing, taken))) add(name.form);
      }
    }
    for (const words of (urdu ? [q.promptUr] : [q.prompt, q.promptAr]).flatMap(printedWords)) {
      if (!slipKeys(q, words).some((key) => targets.near(key, ARABIC.test(key)))) continue;
      const result = validateAnswer(q, words);
      if (result.status === "accepted" && result.method === "close") add(words);
    }
    if (found.size) out.set(q.id, [...found].sort());
  }
  return out;
}
