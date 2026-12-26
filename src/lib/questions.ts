import bank from "@/data/questions.json";
import { GRADES, gradeIndex, type GradeId } from "./grades";
import { createLookalikes } from "./lookalikes";
import { questionRarity, type Level } from "./rarity";
import { QUESTIONS_PER_GAME } from "./scoring";

export type CategoryId =
  | "quran"
  | "hadith"
  | "sahabah"
  | "prophets"
  | "scholars"
  | "books"
  | "history"
  | "fiqh"
  | "arabic"
  | "geography";

export interface Category {
  id: CategoryId;
  name: string;
  nameAr: string;
  nameUr: string;
}

export interface Answer {
  id: string;
  /** Canonical English/transliterated form shown to players. */
  text: string;
  textAr: string | null;
  /** Judged familiarity, fixed once: 1 (an answer anyone might give) to 6 (specialists only). Level N earns the Nth grade. */
  level: Level;
  /** Alternative spellings, transliterations, kunyas and translations. */
  aliases: string[];
  /** Reference supporting the answer (verse, hadith number, date, etc.). */
  source: string | null;
  note: string | null;
  /**
   * Word groups that identify a descriptive answer ("Associating partners with Allah"):
   * the input is accepted if it contains every word of any one group.
   */
  keywords?: string[][];
  /** Set when an entry needs a human reviewer's particular attention (all entries are drafts). */
  review?: "flagged";
  /** The question this answer was borrowed from by an `include:` line, if any. */
  from?: string;
  /** Set for answers added from the answer archive rather than the curated list. */
  archive?: ArchiveInfo;
  /** The answer in Urdu, its other Urdu forms and its note (empty: none to show), once addUrdu has added them (content/urdu/). */
  textUr?: string | null;
  aliasesUr?: string[];
  noteUr?: string;
}

/** How an answer outside the curated list came to be accepted. */
export interface ArchiveInfo {
  /** ai_accepted: the answer checker accepted it and a person has yet to confirm; verified: a reviewer confirmed it. */
  status: "ai_accepted" | "verified";
  sources: { title: string; url: string }[];
  /** Why it counts, in a sentence. */
  reason: string | null;
  /** The same in Arabic, when the checker gave it. */
  reasonAr?: string | null;
  /** The same in Urdu, when the checker gave it. */
  reasonUr?: string | null;
}

/** A plausible answer that is not accepted, with the reason shown to the player. */
export interface NearMiss {
  text: string;
  aliases: string[];
  note: string;
  /** The note in Arabic, when the content files give one. */
  noteAr?: string | null;
  /** Qualifying words that turn an accepted answer into this near miss ("eating *forgetfully*"). */
  keywords?: string[][];
  /** The near miss in Urdu, its other Urdu forms, and the note in Urdu, once addUrdu has added them. */
  textUr?: string | null;
  aliasesUr?: string[];
  noteUr?: string | null;
}

export type ContentStatus = "draft" | "reviewed" | "published";

export interface Question {
  id: string;
  category: CategoryId;
  prompt: string;
  promptAr: string | null;
  difficulty: "easy" | "medium" | "hard";
  status: ContentStatus;
  source: string;
  note: string | null;
  /** Words ignored when matching, e.g. "surah" or "imam". */
  stopwords: string[];
  /** Only exact spellings and listed variants are accepted (no fuzzy matching). */
  strictSpelling: boolean;
  answers: Answer[];
  nearMisses: NearMiss[];
  /**
   * Folded names that look like a typing slip of an answer here but are the right name of something
   * else in the bank ("Zambia" beside The Gambia). Added when the site is built (lib/others.ts).
   */
  others?: string[];
  /** No longer asked, but kept so results of earlier dives still show. */
  retired?: boolean;
  /** The question in Urdu, and words ignored in an Urdu answer to it, once addUrdu has added them. */
  promptUr?: string | null;
  stopwordsUr?: string[];
  /** The Urdu names of other things that look like a slip of an answer here, like `others`. */
  othersUr?: string[];
}

export interface QuestionBank {
  version: number;
  status: ContentStatus;
  reviewNotice: string;
  categories: Category[];
  questions: Question[];
}

export const QUESTION_BANK = bank as unknown as QuestionBank;
export const CATEGORIES: readonly Category[] = QUESTION_BANK.categories;
/** Every question that can be asked (retired ones are left out). */
export const QUESTIONS: readonly Question[] = QUESTION_BANK.questions.filter((q) => !q.retired);

const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
/** Includes retired questions, so saved dives that used them can still be shown. */
const QUESTION_BY_ID = new Map(QUESTION_BANK.questions.map((q) => [q.id, q]));

export function getCategory(id: CategoryId): Category {
  const category = CATEGORY_BY_ID.get(id);
  if (!category) throw new Error(`Unknown category: ${id}`);
  return category;
}

export function getQuestion(id: string): Question | undefined {
  return QUESTION_BY_ID.get(id);
}

/** A near miss's note in Arabic, looked up again for one saved before it had one. */
export function nearMissNoteAr(questionId: string, near: Pick<NearMiss, "text" | "noteAr">): string | null {
  return near.noteAr ?? getQuestion(questionId)?.nearMisses.find((m) => m.text === near.text)?.noteAr ?? null;
}

export function getAnswer(question: Question, answerId: string | null): Answer | undefined {
  return answerId ? question.answers.find((a) => a.id === answerId) : undefined;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface PickOptions {
  count?: number;
  random?: () => number;
  /** Ids of the questions already asked, longest ago first: they come back only when the rest run out. */
  asked?: readonly string[];
}

/** How many of the latest questions a new dive should not resemble: about three dives. */
const LOOKALIKE_WINDOW = 3 * QUESTIONS_PER_GAME;
const alike = createLookalikes();

/**
 * Picks the questions for one dive: as many different categories as possible, first those never
 * asked on this device, then those asked longest ago. Questions that nearly ask the same thing
 * (lib/lookalikes.ts) are kept out of one dive, and away from the last few, when possible.
 */
export function pickGameQuestions(
  pool: readonly Question[] = QUESTIONS,
  { count = QUESTIONS_PER_GAME, random = Math.random, asked = [] }: PickOptions = {}
): Question[] {
  const lastAsked = new Map(asked.map((id, i) => [id, i]));
  const fresh = shuffled(pool.filter((q) => !lastAsked.has(q.id)), random);
  const again = pool.filter((q) => lastAsked.has(q.id)).sort((a, b) => lastAsked.get(a.id)! - lastAsked.get(b.id)!);
  const recent = asked.slice(-LOOKALIKE_WINDOW).flatMap((id) => getQuestion(id) ?? []);

  const picked: Question[] = [];
  const take = (from: readonly Question[], { newCategory = false, distinct = false }) => {
    for (const q of from) {
      if (picked.length >= count) return;
      if (picked.includes(q)) continue;
      if (newCategory && picked.some((p) => p.category === q.category)) continue;
      if (distinct && [...picked, ...recent].some((p) => alike(p, q))) continue;
      picked.push(q);
    }
  };
  take(fresh, { newCategory: true, distinct: true });
  take(fresh, { newCategory: true });
  take(again, { newCategory: true });
  take(fresh, { distinct: true });
  take(fresh, {});
  take(again, {});
  return shuffled(picked, random);
}

/**
 * Up to `limit` example answers with grades rarer than `grade` (rarest first), one per
 * grade, to show what the player could have dived for.
 */
export function deeperAnswers(question: Question, grade: GradeId | null, limit = 3): Answer[] {
  const floor = grade ? gradeIndex(grade) : -1;
  const rarity = questionRarity(question);
  const out: Answer[] = [];
  for (const g of [...GRADES].reverse()) {
    if (gradeIndex(g) <= floor || out.length >= limit) continue;
    const example = question.answers.find((a) => !a.archive && rarity.get(a.id)?.grade === g);
    if (example) out.push(example);
  }
  return out;
}

/** The best-known answer of a question (for "answers that would have counted"). */
export function commonestAnswer(question: Question): Answer | undefined {
  return question.answers.reduce<Answer | undefined>((best, a) => (!best || a.level < best.level ? a : best), undefined);
}

export { seededRandom } from "./dailyDeal";
