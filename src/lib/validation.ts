// Answer validation: matches free text (English, transliterated Arabic or Arabic script)
// against a question's accepted answers and their aliases.
//
// Matching runs in passes, strictest first:
//   1. exact     – same text once case, punctuation, diacritics, articles ("al-", "ash-")
//                  and question stopwords ("surah", "imam") are ignored
//   2. spelling  – same text after folding common transliteration variants
//                  (Mohammed/Muhammad, Uthman/Usman, Taymiyya/Taymiyyah, Abdur/Abd al-…)
//   3. keyword   – for descriptive answers, the input contains every word of one of the
//                  answer's keyword groups ("associating partners with Allah" → shirk);
//                  qualifying words on a near miss ("eating forgetfully") win over these
//   4. close     – a small typo (edit distance scaled to the length of the name), unless what was
//                  typed is the right name of something else in the bank (question.others)
// When one input matches several answers, the best-known one is awarded. Grades and points
// come from rarity.ts.
//
// Once a question has its Urdu (addUrdu in urdu.ts: in the browser for players who chose Urdu, and
// always on the server), its Urdu forms are matched in the same passes, and an answer in Arabic
// letters gets one more after the exact one (urduMatches): the same words without a title before
// the name ("حضرت"), link words ("کا", "کی"), a closing verb ("زکوٰۃ دینا" for "زکوٰۃ") or a plural ending.

import type { Answer, NearMiss, Question } from "./questions";
import type { GradeId } from "./grades";
import { answerRarity } from "./rarity";
import { arabicTitle, authorDied, authorNames, bareName, isBookQuestion, titleForms } from "./bookTitles";

/** "suggested": the player confirmed a "Did you mean …?" suggestion (suggestAnswer). */
export type MatchMethod = "exact" | "spelling" | "keyword" | "close" | "fuller" | "name" | "suggested";

export type ValidationResult =
  | { status: "accepted"; answer: Answer; grade: GradeId; points: number; method: MatchMethod }
  | { status: "rejected"; nearMiss: NearMiss | null }
  /** A title that several listed books share: the player should add the author. Books only. */
  | { status: "ambiguous"; answers: Answer[] }
  | { status: "empty" };

export const MAX_ANSWER_LENGTH = 80;

/** The question's own answer that goes by this name (exactly, or in another transliteration), if any. */
export function answerNamed(question: Question, name: string): Answer | null {
  const found = validateAnswer(question, name);
  return found.status === "accepted" && (found.method === "exact" || found.method === "spelling") ? found.answer : null;
}

/** Whether two names are the same word or words, whatever their marks, article or Arabic or Urdu letters: "صهيل", "صہیل". */
export function sameWords(a: string, b: string): boolean {
  return canonicalKey(tokenize(a)) === canonicalKey(tokenize(b));
}

const ARABIC = /[؀-ۿ]/;
const APOSTROPHES = /['’‘`´ʿʾʻʼ′]/g;
const LIGATURES = /[ﷲﷺﷻ]/g; // ﷲ ﷺ ﷻ

/** Arabic definite article in transliteration, including sun-letter forms. */
const ARTICLES = new Set(["al", "el", "ul", "il", "ar", "as", "ash", "at", "ad", "adh", "az", "an", "ath"]);
const GLOBAL_STOPWORDS = new Set(["the"]);
const TOKEN_EQUIVALENTS: Record<string, string> = {
  bin: "ibn",
  ben: "ibn",
  b: "ibn",
  bint: "bint",
  bt: "bint",
  abi: "abu",
  aba: "abu",
  bani: "banu",
  bany: "banu",
};
const NUMERALS: Record<string, string> = {
  i: "1", "1": "1", first: "1", "1st": "1",
  ii: "2", "2": "2", second: "2", "2nd": "2",
  iii: "3", "3": "3", third: "3", "3rd": "3",
  iv: "4", "4": "4", fourth: "4", "4th": "4",
  v: "5", "5": "5", fifth: "5", "5th": "5",
  vi: "6", "6": "6", sixth: "6", "6th": "6",
};
/** "Abd" written as a separate word: joined to the following name before folding. */
const ABD_FORMS = new Set([
  "abd", "abdu", "abdul", "abdal", "abdel", "abdil", "abdur", "abdar", "abdus", "abdas",
  "abdun", "abdan", "abdush", "abdash", "abdut", "abdat", "abdud", "abdad", "abduz", "abdaz",
]);

function baseNormalize(input: string): string {
  return input
    .replace(LIGATURES, " ")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ") // (ra), (as), [notes]
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // Latin diacritics, Arabic harakat and hamza seats
    .toLowerCase()
    .replace(/ٱ/g, "ا")
    .replace(/[ةۃہھ]/g, "ه")
    .replace(/[ىیے]/g, "ي")
    .replace(/ک/g, "ك")
    .replace(/ں/g, "ن")
    .replace(/ـ/g, "")
    .replace(APOSTROPHES, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function arabicToken(token: string): string {
  if (!ARABIC.test(token)) return token;
  // The article joined to the word before it: "عبدالرحمن", "ذوالنورين", "ابوالقاسم", "دارالسلام".
  let t = token.replace(/^(عبد|ذو|ابو|دار)ال(?=.{2})/u, "$1");
  if (t.length >= 4 && t.startsWith("ال")) t = t.slice(2);
  if (t.length > 1) t = t.replace(/ء+$/u, "");
  return t;
}

export function stopwordSet(words: readonly string[]): Set<string> {
  const set = new Set<string>();
  for (const w of words) {
    for (const t of baseNormalize(w).split(" ")) if (t) set.add(arabicToken(t));
  }
  return set;
}

interface Word {
  token: string;
  /** Written with the article: "al-Madani", "المدني". */
  articled: boolean;
}

/** First words of a construct ("Yawm al-…") that players often join to the article: "Yawmul Fasl". */
const CONSTRUCT_HEADS = new Set(["yawm", "bayt", "ahl", "dar", "umm", "laylat", "surat", "sahih", "jami", "kitab", "nur", "ruh", "shahr", "ayat"]);

/** "yawmul" → "yawm", "ul": the article written joined to the word before it. */
function splitJoinedArticle(raw: string, stopwords: Set<string>): string[] {
  const m = raw.match(/^([a-z]{3,})(ul|il)$/);
  if (!m || !(CONSTRUCT_HEADS.has(m[1]) || stopwords.has(m[1]))) return [raw];
  return [m[1], "al"];
}

/** tokenize(), keeping for each token whether it carried the article. */
function tokenizeWords(input: string, stopwords: Set<string> = new Set()): Word[] {
  const base = baseNormalize(input.slice(0, MAX_ANSWER_LENGTH * 2));
  if (!base) return [];
  const words: (Word & { article: boolean })[] = [];
  let afterArticle = false;
  for (const raw of base.split(" ").flatMap((t) => splitJoinedArticle(t, stopwords))) {
    const token = arabicToken(raw);
    const articled = afterArticle || (token !== raw && raw.startsWith("ال"));
    // A word right after an article is the word itself, even when it looks like one:
    // "al-'As" is the name 'As, not two articles.
    const article: boolean = ARTICLES.has(token) && !afterArticle;
    afterArticle = article;
    if (token && !GLOBAL_STOPWORDS.has(token) && !stopwords.has(token)) words.push({ token, articled, article });
  }
  // A name that is only an article-like word ("'Ad", the people of Hud) keeps it.
  const meaningful = (words.some((w) => !w.article) ? words.filter((w) => !w.article) : words).map(({ token, articled }) => ({ token, articled }));
  const kept = meaningful.map((w, i) => ({ ...w, token: (i > 0 && NUMERALS[w.token]) || TOKEN_EQUIVALENTS[w.token] || w.token }));

  const merged: Word[] = [];
  for (let i = 0; i < kept.length; i++) {
    if (ABD_FORMS.has(kept[i].token) && i + 1 < kept.length) {
      merged.push({ token: kept[i].token + kept[i + 1].token, articled: kept[i].articled });
      i++;
    } else {
      merged.push(kept[i]);
    }
  }
  return merged;
}

/** Splits text into normalised tokens with articles, stopwords and honorifics removed. */
export function tokenize(input: string, stopwords: Set<string> = new Set()): string[] {
  return tokenizeWords(input, stopwords).map((w) => w.token);
}

/**
 * English words that the folding below would turn into another English word ("son" and "sun",
 * "sheep" and "ship"). They are not transliterated Arabic, so they keep their own spelling.
 */
const ENGLISH_WORDS = new Set(
  ("son sons sun ship ships sheep wall walls well wells wealth queen queens coin coins moth moths mouth mouths ear ears earth " +
    "heel heels hill hills hair hairs heir heirs four fur heat hat hats mat mats meat leader leaders ladder ladders hall halls hell " +
    "room rooms bed beds bread rock rocks rook mule mole mouse moose cod cud paper pepper peace pace god gods good goods boy buy " +
    "seal sell beast best prey pray lice like dog wheat what").split(" ")
);

/** Folds common English transliteration variants of Arabic into one spelling. */
function foldToken(token: string): string {
  if (ARABIC.test(token) || ENGLISH_WORDS.has(token)) return token;
  return token
    .replace(/^abd[uaei](?:l|(sh|th|dh|r|s|n|d|t|z)(?=\1))/, "abd") // abdul-, abdur-r… → abd
    .replace(/ch/g, "sh")
    .replace(/ph/g, "f")
    .replace(/q/g, "k")
    .replace(/c/g, "k")
    .replace(/x/g, "ks")
    .replace(/th/g, "s")
    .replace(/dh/g, "z")
    .replace(/ou|oo|uu/g, "u")
    .replace(/ee|ii/g, "i")
    .replace(/aw/g, "au")
    .replace(/e/g, "a")
    .replace(/o/g, "u")
    .replace(/ai/g, "ay")
    .replace(/(.)\1+/g, "$1")
    .replace(/([^aiuy])y$/, "$1i")
    .replace(/([aiu])h$/, "$1");
}

export function canonicalKey(tokens: readonly string[]): string {
  return tokens.join("");
}

export function looseKey(tokens: readonly string[]): string {
  return tokens.map(foldToken).join("");
}

function verbatimKey(input: string): string {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(APOSTROPHES, "")
    .replace(/[\s\-_.]+/g, " ")
    .trim();
}

/** Optimal string alignment distance (Levenshtein plus adjacent transpositions). */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let prev2 = new Array<number>(cols).fill(0);
  let prev = Array.from({ length: cols }, (_, j) => j);
  for (let i = 1; i < rows; i++) {
    const cur = new Array<number>(cols);
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[cols - 1];
}

/**
 * Typos allowed for a name of this length; leading ibn/abu/umm/bint/abd don't count, in either script:
 * "أبو بكر" and "أبو بكرة" are two Companions.
 */
export function allowedEdits(key: string): number {
  const len = key.replace(/^(ibn|abu|um|bint|abd|ابن|ابو|ابي|بنت|عبد)/, "").length;
  if (len <= 4) return 0;
  if (len <= 7) return 1;
  if (len <= 12) return 2;
  return 3;
}

/**
 * The same for an Urdu name. Urdu leaves its short vowels out, so its words are shorter and more
 * alike: "انصاف" (justice) and "انصات" (listening), "ابوبکر" and "ابوبکرہ" are different answers.
 */
function allowedUrduEdits(key: string): number {
  const len = key.replace(/^(ابن|ابو|ابي|ام|بنت|عبد)/, "").length;
  if (len <= 5) return 0;
  if (len <= 9) return 1;
  if (len <= 14) return 2;
  return 3;
}

function digits(s: string): string {
  return s.replace(/\D/g, "");
}

interface Entry<T> {
  target: T;
  /** One of its Urdu names. */
  urdu: boolean;
  verbatim: string;
  canonical: string;
  loose: string;
  tokens: string[];
}

interface KeywordEntry<T> {
  target: T;
  /** Each group holds folded tokens; all of a group's tokens must appear in the input. */
  groups: string[][];
}

interface QuestionIndex {
  stopwords: Set<string>;
  /** Folded names of other things in the bank, never read as a slip of an answer here (lib/others.ts). */
  others: Set<string>;
  answers: Entry<Answer>[];
  nearMisses: Entry<NearMiss>[];
  answerKeywords: KeywordEntry<Answer>[];
  nearMissKeywords: KeywordEntry<NearMiss>[];
  /** Which books go by each title; null when the question is not about books. */
  books: BookIndex | null;
  /** For an answer in Arabic letters, once the question has its Urdu. */
  urdu: { stopwords: Set<string>; answers: UrduEntry<Answer>[]; nearMisses: UrduEntry<NearMiss>[] } | null;
}

/**
 * The letters an answer is typed in. A name in Arabic letters can only match an answer in Arabic
 * letters, and one in Latin letters only an answer in Latin letters, so a question is indexed for
 * the letters it is asked about ("any": an answer that mixes the two). Most answers have more
 * names in one script than the other, and the server has little time for each request.
 */
type Script = "latin" | "arabic" | "any";
const LATIN = /[a-z]/i;

function scriptOf(text: string): Script {
  if (!ARABIC.test(text)) return "latin";
  return LATIN.test(text) ? "any" : "arabic";
}

function inScript(form: string, script: Script): boolean {
  const own = scriptOf(form);
  return script === "any" || own === "any" || own === script || !(ARABIC.test(form) || LATIN.test(form));
}

const indexCache = new WeakMap<Question, Partial<Record<Script, QuestionIndex>>>();

function entriesFor<T extends Answer | NearMiss>(target: T, forms: readonly (string | null)[], stop: Set<string>, script: Script): Entry<T>[] {
  const out: Entry<T>[] = [];
  const add = (form: string | null, urdu: boolean) => {
    if (!form || !inScript(form, script)) return;
    const tokens = tokenize(form, stop);
    const canonical = canonicalKey(tokens);
    if (canonical) out.push({ target, urdu, verbatim: verbatimKey(form), canonical, loose: looseKey(tokens), tokens });
  };
  for (const form of forms) add(form, false);
  for (const form of urduForms(target)) add(form, true);
  return out;
}

/** Keyword groups as folded tokens; groups that normalise to nothing are dropped. */
export function keywordGroups(groups: readonly (readonly string[])[] | undefined): string[][] {
  if (!groups) return [];
  return groups
    .map((group) => group.flatMap((word) => tokenize(word)).map(foldToken))
    .filter((group) => group.length > 0);
}

function keywordEntries<T extends { keywords?: string[][] }>(targets: readonly T[]): KeywordEntry<T>[] {
  return targets
    .map((target) => ({ target, groups: keywordGroups(target.keywords) }))
    .filter((e) => e.groups.length > 0);
}

export function indexQuestion(question: Question, script: Script = "any"): QuestionIndex {
  const cached = indexCache.get(question) ?? {};
  const known = cached[script];
  if (known) return known;
  // Stopwords and keywords are the same for every script.
  const { stopwords, answerKeywords, nearMissKeywords } = cached.any ??
    cached.latin ??
    cached.arabic ?? {
      stopwords: stopwordSet(question.stopwords),
      answerKeywords: keywordEntries(question.answers),
      nearMissKeywords: keywordEntries(question.nearMisses),
    };
  const index: QuestionIndex = {
    stopwords,
    others: new Set([...(question.others ?? []), ...(question.othersUr ?? [])]),
    answers: question.answers.flatMap((a) => entriesFor(a, [a.text, a.textAr, ...a.aliases], stopwords, script)),
    nearMisses: question.nearMisses.flatMap((n) => entriesFor(n, [n.text, ...n.aliases], stopwords, script)),
    answerKeywords,
    nearMissKeywords,
    books: isBookQuestion(question) ? indexBooks(question, stopwords, script) : null,
    urdu: script !== "latin" && question.promptUr ? indexUrdu(question) : null,
  };
  indexCache.set(question, { ...cached, [script]: index });
  return index;
}

/** Forgets a question's index, after its answers were given their Urdu in place (addUrdu). */
export function clearIndex(question: Question): void {
  indexCache.delete(question);
}

// ── Books that share a title ──

interface BookIndex {
  /** Every title, folded, with the books that go by it. */
  titles: Map<string, Answer[]>;
  /** Only the titles that books by different authors share: the player is asked for the author. */
  shared: Map<string, Answer[]>;
}

/**
 * A title's folded words as one key, without "kitab" before it ("Kitab al-Sunnah" is also called
 * "al-Sunnah") and without an article joined to the word before it ("Fathul Bari", "Fiqhus Sirah").
 */
function titleKey(loose: readonly string[]): string {
  return loose
    .slice(loose.length > 1 && (loose[0] === "kitab" || loose[0] === "كتاب") ? 1 : 0)
    .map((word, i, all) => (i + 1 < all.length && /^[a-z]{3,}u[a-z]$/.test(word) && ["l", all[i + 1][0]].includes(word.at(-1)!) ? word.slice(0, -2) : word))
    .join("");
}

/** The books, by different authors, that share this title; null when it says which book is meant. */
function sharing(index: Pick<QuestionIndex, "books">, tokens: readonly string[]): Answer[] | null {
  return index.books?.shared.get(titleKey(tokens.map(foldToken))) ?? null;
}

/** Words around an author's name that do not say who it is. */
const AUTHOR_LINKS = stopwordSet([
  "of", "by", "li", "from", "imam", "shaykh", "sheikh", "shaikh", "qadi", "hafiz", "allamah", "allama", "mulla", "mawlana", "maulana", "hazrat", "author",
  "الإمام", "للإمام", "الشيخ", "للشيخ", "القاضي", "للقاضي", "الحافظ", "للحافظ", "العلامة", "للعلامة", "تأليف", "المؤلف", "از", "کا", "کی", "کے", "مولانا", "حضرت", "ملا",
]);
const FOLDED_LINKS = new Set([...AUTHOR_LINKS].map(foldToken));
const isLink = (word: string) => AUTHOR_LINKS.has(word) || FOLDED_LINKS.has(word);
/** Words that many names have: one of these alone does not name an author. */
const NAME_PARTS = new Set(["ibn", "abu", "ابن", "بن", "ابو", "ابي"]);

/** An author's name as folded words, without titles such as "imam". */
function authorWords(name: string): string[] {
  return tokenize(name, AUTHOR_LINKS).map(foldToken);
}

/** Whether the notes name two different authors. Unknown authors are not taken to differ. */
function differentAuthors(a: Answer, b: Answer): boolean {
  const [one, two] = [a, b].map((book) => authorNames(book).map(authorWords).filter((name) => name.length));
  if (!one.length || !two.length) return false;
  const [diedA, diedB] = [authorDied(a), authorDied(b)];
  if (diedA && diedB && diedA !== diedB) return true;
  const within = (x: string[], y: string[]) => x.every((w) => y.includes(w));
  return !one.some((x) => two.some((y) => within(x, y) || within(y, x)));
}

/** Whether a title that all these books go by needs the author to say which is meant. */
function needAuthor(books: readonly Answer[]): boolean {
  return books.some((a, i) => books.slice(i + 1).some((b) => differentAuthors(a, b)));
}

function indexBooks(question: Question, stop: Set<string>, script: Script): BookIndex {
  const titles = new Map<string, Answer[]>();
  const key = (form: string) => titleKey(tokenize(form, stop).map(foldToken));
  const add = (title: string, book: Answer) => {
    const books = titles.get(title) ?? [];
    if (title && !books.includes(book)) titles.set(title, [...books, book]);
  };
  for (const answer of question.answers) {
    for (const form of titleForms(answer)) {
      if (inScript(form, script)) add(key(form), answer);
    }
  }
  if (script !== "latin") {
    // A title shared in English is shared in Arabic too, though the list may not say so: al-Asl is
    // also called Al-Mabsut, and so "المبسوط".
    for (const [title, books] of indexQuestion(question, "latin").books?.shared ?? []) {
      for (const book of books) {
        const arabic = key(bareName(book)) === title ? arabicTitle(book) : null;
        if (arabic) books.forEach((other) => add(key(arabic), other));
      }
    }
  }
  const shared = new Map([...titles].filter(([, books]) => books.length > 1 && needAuthor(books)));
  return { titles, shared };
}

/** Whether a typed word is this word of an author's name, perhaps with a slip: "marghinany", "Marghinani's", "للمرغيناني". */
function isAuthorWord(typed: string, word: string): boolean {
  const forms = [typed, typed.replace(/s$/, ""), ...(ARABIC.test(typed) ? [typed.replace(/^لل?/u, "")] : [])];
  return forms.some((form) => form.length > 1 && (form === word || editDistance(form, word, 2) <= wordEdits(word)));
}

/**
 * The book meant by a title with its author before or after it, in any wording: "Al-Hidayah by
 * al-Marghinani", "Ibn Kathir's Sirah", "الكافي لابن قدامة". Null when no listed book of that title is
 * by that author; several when the author's name given fits more than one.
 */
function byTitleAndAuthor(index: QuestionIndex, tokens: string[]): Answer[] {
  if (!index.books) return [];
  const loose = tokens.map(foldToken);
  for (let size = loose.length - 1; size > 0; size--) {
    for (const [title, rest] of [
      [loose.slice(0, size), loose.slice(size)],
      [loose.slice(-size), loose.slice(0, -size)],
    ]) {
      const books = index.books.titles.get(titleKey(title));
      const author = rest.filter((w) => !isLink(w));
      if (!books || !author.some((w) => !NAME_PARTS.has(w))) continue;
      const names = (book: Answer) => authorNames(book).map(authorWords);
      const fits = books.filter((book) => names(book).some((name) => author.every((w) => name.some((n) => isAuthorWord(w, n)))));
      if (!fits.length) continue;
      const whole = fits.filter((book) => names(book).some((name) => name.join(" ") === author.join(" ")));
      return whole.length ? whole : fits;
    }
  }
  return [];
}

const BRACKETS = /[()[\]]/g;

/** The verdict when the input names one book, or still fits several, by title and author; otherwise null. */
function titleAndAuthor(question: Question, index: QuestionIndex, text: string): ValidationResult | null {
  // The author may be given in brackets, which are otherwise left out of an answer.
  const books = byTitleAndAuthor(index, tokenize(text.replace(BRACKETS, " "), index.stopwords));
  if (!books.length) return null;
  return needAuthor(books) ? { status: "ambiguous", answers: books } : accepted(question, books, "fuller");
}

/**
 * The verdict on what a player typed after being asked whose `title` they mean (null when they were
 * not asked): the author alone is enough, "al-Marghinani" after "Al-Hidayah".
 */
export function validateReply(question: Question, title: string | null, input: string): ValidationResult {
  if (title && input.trim()) {
    const text = `${title} ${input}`;
    const found = titleAndAuthor(question, indexQuestion(question, scriptOf(text)), text);
    if (found?.status === "accepted") return found;
  }
  return validateAnswer(question, input);
}

/**
 * Whether a spelling the answer checker took for this listed book leaves open whose book it is: it is
 * no longer than a title the book shares, and does not name the author.
 */
export function leavesAuthorOpen(question: Question, book: Answer, input: string): boolean {
  const { books, stopwords } = indexQuestion(question);
  if (!books) return false;
  const typed = tokenize(input, stopwords).map(foldToken);
  const names = authorNames(book).flatMap(authorWords).filter((w) => !NAME_PARTS.has(w));
  if (typed.some((w) => names.some((n) => isAuthorWord(w, n)))) return false;
  return titleForms(book).some((form) => {
    const title = tokenize(form, stopwords);
    return title.length >= typed.length && !!sharing({ books }, title)?.includes(book);
  });
}

/** The listed answer with exactly this name, as a verdict: a title it shares with another book does not matter here. */
export function listedAnswer(question: Question, name: string): ValidationResult {
  const answer = question.answers.find((a) => a.text === name);
  return answer ? accepted(question, [answer], "exact") : validateAnswer(question, name);
}

// ── Urdu ──

/** Letters that Urdu writes and Arabic does not (Arabic has ي ك ه where Urdu has ی ک ہ). */
const URDU_LETTERS = /[ٹڈڑںہھےۓیکگچپژۂۃ]/;
/** Titles said before a name in Urdu, never part of an answer. */
const URDU_TITLES = stopwordSet(["حضرت", "سیدنا", "سیدہ", "جناب"]);
/** Link words that carry no meaning of their own in an answer: "شعیب کی بیٹیاں", "شعیب بیٹیاں". */
const URDU_LINKS = stopwordSet(["کا", "کی", "کے", "کو", "سے", "میں", "پر", "نے", "اور", "و", "والا", "والی", "والے", "ہے", "ہیں", "تھا", "تھی", "تھے", "ہی", "بھی"]);
/** Verbs that close a phrase naming an act: "زکوٰۃ دینا" is zakat, "روزہ رکھنا" the fast. */
const URDU_VERBS = stopwordSet(["کرنا", "کرنے", "رکھنا", "رکھنے", "دینا", "دینے", "لینا", "لینے", "ہونا", "ہونے", "پڑھنا", "پڑھنے", "کہنا", "کہنے", "بولنا", "بولنے", "لانا", "لانے", "ادا"]);

function urduForms(target: Answer | NearMiss): string[] {
  return target.textUr ? [target.textUr, ...(target.aliasesUr ?? [])] : [];
}

/** An Urdu text as keys to compare: its words, and (where there is one) without its closing verb. */
interface UrduKeys {
  /** Titles, blessings and link words left out; also with the last word made singular. */
  plain: Set<string>;
  /** The same without a closing verb; empty when there is no verb to leave out. */
  bare: Set<string>;
}

interface UrduEntry<T> extends UrduKeys {
  target: T;
}

/** An Urdu word without its plural ending: "کھجوریں" → "کھجور", "بلیاں" → "بلی", "گھوڑے" → "گھوڑا", "گھوڑہ". */
function urduSingulars(word: string): string[] {
  if (word.length < 4) return [];
  if (word.endsWith("یاں")) return [word.slice(0, -2)];
  if (word.endsWith("ئیں")) return [word.slice(0, -3)];
  if (word.endsWith("یں")) return [word.slice(0, -2)];
  if (word.endsWith("یوں")) return [word.slice(0, -2), word.slice(0, -3)];
  if (word.endsWith("وں")) return [word.slice(0, -2), `${word.slice(0, -2)}ا`, `${word.slice(0, -2)}ہ`];
  if (word.endsWith("ے")) return [`${word.slice(0, -1)}ا`, `${word.slice(0, -1)}ہ`];
  return [];
}

/**
 * An Urdu answer's words without the question's own words, titles and blessings: "حضرت عمر رضی اللہ عنہ"
 * is "عمر". Titles stay after "ابن" (ابن سیدہ), and the words are left whole when hardly anything
 * would remain of them (بے شہر, where the question is about a شہر).
 */
export function urduWords(text: string, stop: Set<string>): string[] {
  const all = withoutHonorifics(tokenizeWords(text.replace(/بی بی\s/g, " "))).map((w) => w.token);
  const kept = all.filter((w, i) => !stop.has(w) && !(URDU_TITLES.has(w) && all[i - 1] !== "ابن" && all[i - 1] !== "بن"));
  return kept.join("").length < 3 ? all : kept;
}

function urduKeys(text: string, stop: Set<string>): UrduKeys {
  const plain = new Set<string>();
  const bare = new Set<string>();
  const written = text.replace(/\([^)]*\)/g, " ").trim().replace(/[\p{M}\p{P}\s]+$/gu, "");
  const last = /[^\p{P}\s]+$/u.exec(written)?.[0] ?? "";
  const lead = written.slice(0, written.length - last.length);
  const forms = [written, ...urduSingulars(last.replace(/\p{M}/gu, "")).map((s) => lead + s)];
  // The small alif may be written as a full one: "رحمٰن", "رحمان"; "زکوٰۃ", "زکاۃ".
  if (/\u0670\p{L}/u.test(written)) forms.push(written.replace(/و?\u0670(?=\p{L})/gu, "ا"));
  for (const form of forms) {
    const kept = urduWords(form, stop).filter((w) => !URDU_LINKS.has(w));
    if (!kept.length) continue;
    plain.add(kept.join(""));
    let end = kept.length;
    while (end > 1 && URDU_VERBS.has(kept[end - 1])) end--;
    if (end < kept.length) bare.add(kept.slice(0, end).join(""));
  }
  return { plain, bare };
}

function urduEntries<T extends Answer | NearMiss>(targets: readonly T[], stop: Set<string>): UrduEntry<T>[] {
  return targets.flatMap((target) => urduForms(target).map((form) => ({ target, ...urduKeys(form, stop) })));
}

function indexUrdu(question: Question): NonNullable<QuestionIndex["urdu"]> {
  const stopwords = stopwordSet([...question.stopwords, ...(question.stopwordsUr ?? [])]);
  return { stopwords, answers: urduEntries(question.answers, stopwords), nearMisses: urduEntries(question.nearMisses, stopwords) };
}

const overlap = (a: Set<string>, b: Set<string>) => [...a].some((k) => b.has(k));

/**
 * The answers whose Urdu says the same as the input. With `verbs`, one of the two may also leave
 * out the other's closing verb, but two different verbs never match: "قرض لینا" (borrowing) is not
 * "قرض ادا کرنا" (paying a debt).
 */
function urduMatches<T>(entries: readonly UrduEntry<T>[], input: UrduKeys, verbs: boolean): T[] {
  const same = (e: UrduEntry<T>) =>
    verbs ? overlap(e.bare, input.plain) || (e.bare.size === 0 && overlap(e.plain, input.bare)) : overlap(e.plain, input.plain);
  return [...new Set(entries.filter(same).map((e) => e.target))];
}

interface Probe {
  verbatim: string;
  canonical: string;
  loose: string;
  singulars: { canonical: string; loose: string }[];
  arabic: boolean;
  /** Typed with letters that only Urdu has. */
  urdu: boolean;
  tokens: string[];
}

/** English singular stems of a word: "jars" → "jar", "whales" → "whale", "flies" → "fly". */
function stemsOf(token: string): string[] {
  if (ARABIC.test(token) || token.length <= 3 || !token.endsWith("s")) return [];
  const stems = [token.slice(0, -1)];
  if (token.endsWith("es")) stems.push(token.slice(0, -2));
  if (token.endsWith("ies")) stems.push(token.slice(0, -3) + "y");
  return stems;
}

/** The token list with its last word made singular, one list per stem. */
function singularsOf(tokens: string[]): string[][] {
  const last = tokens[tokens.length - 1];
  if (!last) return [];
  return stemsOf(last).map((stem) => [...tokens.slice(0, -1), stem]);
}

/** An article typed without a hyphen: "alfatiha" → "fatiha", "ashshams" → "shams", "annas" → "nas". */
function withoutGluedArticle(token: string): string {
  if (ARABIC.test(token)) return token;
  const sunLetter = token.match(/^a(sh|th|dh|[tdrzsnl])(?=\1)/);
  if (sunLetter && token.length - sunLetter[0].length >= 3) return token.slice(sunLetter[0].length);
  if (/^(al|el)[a-z]{3,}/.test(token)) return token.slice(2);
  return token;
}

function makeProbe(input: string, tokens: string[]): Probe {
  return {
    verbatim: verbatimKey(input),
    canonical: canonicalKey(tokens),
    loose: looseKey(tokens),
    singulars: singularsOf(tokens).map((t) => ({ canonical: canonicalKey(t), loose: looseKey(t) })),
    arabic: ARABIC.test(input),
    urdu: URDU_LETTERS.test(input),
    tokens,
  };
}

/**
 * A long name must not spend all its allowed edits on the one word that tells two names apart
 * ("Mukhtasar al-Karkhi" is not "Mukhtasar al-Far'i"). So, word by word, a word may carry a
 * slip (one edit, or the edits its own length allows) but may not be swapped for a different
 * word. Ordinary slips, short words included, still pass as they did before.
 */
function wordsAreClose(probe: string[], entry: string[]): boolean {
  if (probe.length !== entry.length || probe.length < 2) return true;
  return probe.every((word, i) => {
    const b = entry[i];
    if (word === b || foldToken(word) === foldToken(b)) return true;
    const limit = Math.max(1, allowedEdits(word.length > b.length ? word : b));
    return editDistance(word, b, limit) <= limit;
  });
}

/** The input as typed, then (if different) with glued articles removed. */
function probesFor(input: string, stop: Set<string>): Probe[] {
  const tokens = tokenize(input, stop);
  const probes = [makeProbe(input, tokens)];
  const unglued = tokens.map(withoutGluedArticle);
  if (unglued.some((t, i) => t !== tokens[i])) probes.push({ ...makeProbe(input, unglued), verbatim: "" });
  return probes;
}

/**
 * Same text, same canonical form or same folded spelling. With `singular`, compares the
 * input's singular forms instead; that runs only once no exact form, answer or near miss,
 * has matched, so "The Believers" finds surah 23 before surah 40's alias "The Believer".
 */
function exactMatches<T>(
  entries: Entry<T>[],
  probe: Probe,
  strict: boolean,
  singular = false
): { targets: T[]; method: MatchMethod } | null {
  const pick = (pred: (e: Entry<T>) => boolean) => [...new Set(entries.filter(pred).map((e) => e.target))];
  if (singular) {
    if (strict) return null;
    for (const s of probe.singulars) {
      const found = pick((e) => e.canonical === s.canonical || e.loose === s.loose);
      if (found.length) return { targets: found, method: "spelling" };
    }
    return null;
  }
  let found = pick((e) => e.verbatim === probe.verbatim);
  if (found.length) return { targets: found, method: "exact" };
  found = pick((e) => e.canonical === probe.canonical);
  if (found.length) return { targets: found, method: "exact" };
  if (strict) return null;
  found = pick((e) => e.loose === probe.loose);
  if (found.length) return { targets: found, method: "spelling" };
  return null;
}

function closeMatches<T>(entries: Entry<T>[], probe: Probe): T[] {
  return [...new Set(closeEntries(entries, probe).map((e) => e.target))];
}

/** The names nearest to the input, within the slips allowed. */
function closeEntries<T>(entries: Entry<T>[], probe: Probe): Entry<T>[] {
  if (probe.loose.length < 4) return [];
  const inputDigits = digits(probe.loose);
  let best = Infinity;
  let nearest: Entry<T>[] = [];
  for (const e of entries) {
    if (digits(e.loose) !== inputDigits) continue;
    if (ARABIC.test(e.loose) !== probe.arabic || (e.urdu && !probe.urdu)) continue;
    const max = e.urdu ? allowedUrduEdits(e.loose) : allowedEdits(e.loose);
    if (max === 0) continue;
    if (!wordsAreClose(probe.tokens, e.tokens)) continue;
    const d = editDistance(probe.loose, e.loose, max);
    if (d > max) continue;
    if (d < best) {
      best = d;
      nearest = [e];
    } else if (d === best) {
      nearest.push(e);
    }
  }
  return nearest;
}

/**
 * Every word of the input in folded form, with singular stems and glued articles removed.
 * Question stopwords are kept: a keyword such as "friday" may be one of them.
 */
function keywordTokens(input: string): Set<string> {
  const out = new Set<string>();
  for (const token of tokenize(input)) {
    for (const form of new Set([token, withoutGluedArticle(token)])) {
      out.add(foldToken(form));
      for (const stem of stemsOf(form)) out.add(foldToken(stem));
    }
  }
  return out;
}

/**
 * Targets with a keyword group fully present in the input. When several match, those whose
 * matched groups cover the most input words win ("ghusl before ihram" → the ghusl answer).
 */
/** A keyword word is present as a token, or (from five letters) as the start of one: "necessit" → "necessity". */
function hasKeyword(tokens: Set<string>, word: string): boolean {
  if (tokens.has(word)) return true;
  if (word.length < 5) return false;
  for (const token of tokens) if (token.startsWith(word)) return true;
  return false;
}

function keywordMatches<T>(entries: KeywordEntry<T>[], tokens: Set<string>): T[] {
  let best = 0;
  let targets: T[] = [];
  for (const e of entries) {
    const covered = new Set<string>();
    for (const group of e.groups) {
      if (group.every((t) => hasKeyword(tokens, t))) group.forEach((t) => covered.add(t));
    }
    if (covered.size === 0 || covered.size < best) continue;
    if (covered.size > best) {
      best = covered.size;
      targets = [e.target];
    } else {
      targets.push(e.target);
    }
  }
  return targets;
}

/** The best-known (lowest level) of several matched answers. */
/** Blessings said after a name, as tokens: "(ra)" is already removed with its brackets. */
const BLESSINGS = [
  "ra", "rah", "rh", "raa", "saw", "saws", "pbuh", "pbuhm", "swt",
  "radiallahu anhu", "radiyallahu anhu", "radhiallahu anhu", "radiallahu anha", "radiyallahu anha", "radiallahu anhum",
  "radiyallahu anhum", "rahimahullah", "rahimullah", "rahimahu allah", "rahimahallah", "alayhi salam", "alayhis salam",
  "alaihi salam", "alaihis salam", "alayhi salaam", "alayhis salaam", "sallallahu alayhi wa sallam", "peace be upon him",
  "may allah be pleased with him", "may allah have mercy on him",
  "رضي الله عنه", "رضي الله عنها", "رضي الله عنهم", "رحمه الله", "رحمها الله", "عليه السلام", "عليها السلام",
  "صلى الله عليه وسلم", "تعالى",
  "رضي الله تعالى عنه", "رضي الله تعالى عنها", "رضي الله تعالى عنهم", "رحمة الله عليه", "رحمة الله تعالى عليه", "رحمتہ اللہ علیہ",
  "رحمت اللہ علیہ", "عليه الصلاة والسلام", "علیہ الصلوٰۃ والسلام", "کرم اللہ وجہہ",
].map((phrase) => tokenize(phrase));
/** Words that begin the rest of a long book title: "Al-Hawi al-Kabir fi Fiqh Madhhab al-Imam al-Shafi'i". */
const TITLE_TAIL_STARTS = new Set(["fi", "fee", "wa", "ala", "li", "sharh", "في", "على", "شرح"]);

/**
 * Drops blessings said after a name, keeping at least one word. Titles said before a name
 * are not dropped here, because they can change who is meant ("Imam Ahmad" is Ahmad ibn
 * Hanbal, not the Prophet; "Imam Malik" is not the angel Malik): a question whose answers
 * are people lists the titles to ignore in its own stopwords.
 */
function withoutHonorifics(words: Word[]): Word[] {
  let out = words;
  for (let changed = true; changed; ) {
    changed = false;
    for (const phrase of BLESSINGS) {
      if (phrase.length && out.length > phrase.length && phrase.every((t, i) => out[out.length - phrase.length + i].token === t)) {
        out = out.slice(0, out.length - phrase.length);
        changed = true;
      }
    }
  }
  return out;
}

/** Every folded word of an answer's names and note, to confirm a nisba the player added. */
const answerWords = new WeakMap<Answer, Set<string>>();
function wordsOf(answer: Answer): Set<string> {
  let set = answerWords.get(answer);
  if (!set) {
    set = new Set([answer.text, answer.textAr, ...answer.aliases, answer.note ?? ""].flatMap((f) => tokenize(f ?? "")).map(foldToken));
    answerWords.set(answer, set);
  }
  return set;
}

/**
 * A fuller form of a listed answer: the listed name, then either the rest of a long book
 * title ("… fi Fiqh Madhhab al-Imam al-Shafi'i") or a nisba that the answer's own entry
 * mentions ("ابن كثير المكي" for Ibn Kathir al-Makki); blessings after the name are ignored. A nisba the entry does not mention is not enough:
 * "Hasan al-Basri" is not al-Hasan ibn 'Ali, nor "Umar al-Mukhtar" 'Umar ibn al-Khattab.
 */
function fullerMatches(index: QuestionIndex, words: Word[]): Answer[] {
  const tokens = words.map((w) => w.token);
  const loose = tokens.map(foldToken);
  let best = 0;
  let found: Answer[] = [];
  for (const entry of index.answers) {
    const formTokens = entry.tokens;
    if (formTokens.length === 0 || formTokens.length >= tokens.length) continue;
    if (entry.loose.length < 4) continue;
    if (!formTokens.every((t, i) => foldToken(t) === loose[i])) continue;
    const tail = words.slice(formTokens.length);
    const titleTail = TITLE_TAIL_STARTS.has(tail[0].token) && tail.length <= 10;
    const known = wordsOf(entry.target);
    const nisbaTail =
      tail.length <= 3 && tail.every((w) => w.articled && (known.has(foldToken(w.token)) || known.has(foldToken(w.token.replace(/i$/, "")))));
    if (!titleTail && !nisbaTail) continue;
    if (formTokens.length > best) {
      best = formTokens.length;
      found = [entry.target];
    } else if (formTokens.length === best && !found.includes(entry.target)) {
      found.push(entry.target);
    }
  }
  return found;
}

/** A question whose answers are people: it lists titles such as "imam" or "shaykh" to ignore. */
function namesPeople(question: Question): boolean {
  return PEOPLE_CATEGORIES.has(question.category) && question.stopwords.some((w) => PEOPLE_TITLES.has(w.toLowerCase()));
}
const PEOPLE_CATEGORIES = new Set(["scholars", "sahabah", "prophets", "quran"]);
const PEOPLE_TITLES = new Set(["imam", "shaykh", "sheikh", "sayyiduna", "sayyidatuna", "hazrat", "allamah", "hafiz", "maulana", "mawlana", "qari"]);

/** Given names that can stand before a listed name ("Muhammad Rashid Rida" for Rashid Rida). */
const GIVEN_NAMES = new Set(
  ["muhammad", "mohammed", "ahmad", "ahmed", "mahmud", "mustafa", "ali", "umar", "uthman", "hasan", "husayn", "ibrahim", "ismail", "yusuf", "yahya", "sulayman", "musa", "isa", "khalid", "said", "zayd"]
);
const GIVEN_FOLDED = new Set([...GIVEN_NAMES].map((n) => foldToken(n)));

/** Second halves of compound names: a part that starts with one is cut mid-name ("al-Din al-Nasafi"). */
const NAME_SECOND_HALVES = new Set(["din", "deen", "dawla", "dawlah", "islam", "allah", "rahman", "rahim", "haqq", "mulk", "umma", "ummah"]);

/** Words that join a name to a parent or child: a name after one of these is someone else's. */
const KINSHIP = new Set(["ibn", "bint", "abu", "abi", "umm", "ابن", "بن", "بنت", "أبو", "أبي", "أم"]);

/**
 * Other forms of a listed person's name, for questions whose answers are people:
 *   - a trailing part of two or more words ("Zahid al-Kawthari" for Muhammad Zahid al-Kawthari);
 *   - up to two given names before a listed name of two or more words ("Muhammad Zahid
 *     al-Kawthari" for Zahid al-Kawthari).
 * Kinship words guard both: "Abd Allah ibn 'Umar ibn al-Khattab" is not 'Umar ibn al-Khattab,
 * and a part that starts mid-lineage is never matched.
 */
function nameFormMatches<T>(entries: Entry<T>[], words: Word[]): T[] {
  const loose = words.map((w) => foldToken(w.token));
  if (loose.length < 2 || loose.length > 7) return [];
  let best = 0;
  let found: T[] = [];
  const take = (target: T, size: number) => {
    if (size > best) {
      best = size;
      found = [target];
    } else if (size === best && !found.includes(target)) found.push(target);
  };
  for (const entry of entries) {
    const form = entry.tokens.map(foldToken);
    if (form.length < 2 || form.join("").length < 6) continue;
    // A trailing part of the listed form.
    if (loose.length < form.length) {
      const tail = form.slice(form.length - loose.length);
      if (!KINSHIP.has(loose[0]) && !NAME_SECOND_HALVES.has(loose[0]) && tail.every((t, i) => t === loose[i]) && !KINSHIP.has(form[form.length - loose.length - 1]) && loose[loose.length - 1].length >= 4) take(entry.target, loose.length);
    }
    // Given names before the whole listed form.
    const extra = loose.length - form.length;
    if (extra >= 1 && extra <= 2 && !KINSHIP.has(form[0])) {
      const lead = loose.slice(0, extra);
      const given = (t: string) => GIVEN_FOLDED.has(t) || /^abd/.test(t);
      if (form.every((t, i) => t === loose[extra + i]) && lead.every(given)) take(entry.target, form.length);
    }
  }
  return found;
}

function mostCommon(answers: Answer[]): Answer {
  return answers.reduce((best, a) => (a.level < best.level ? a : best));
}

function accepted(question: Question, answers: Answer[], method: MatchMethod): ValidationResult {
  const answer = mostCommon(answers);
  const { grade, points } = answerRarity(question, answer.id);
  return { status: "accepted", answer, grade, points, method };
}

/** A text as it is written, with its apostrophes and hamzas: only case, spacing and the kind of apostrophe are ignored. */
function asWritten(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(APOSTROPHES, "'").replace(/\s+/g, " ").trim();
}

/**
 * The near miss the input is written exactly like, when no answer is. Matching ignores apostrophes
 * and hamzas, so without this "Arab" (a near miss) would count as "A'rab" (the Bedouins), and "كان"
 * (a verb) as "كأنّ" (a particle).
 */
function spelledAsNearMiss(question: Question, text: string): NearMiss | null {
  const typed = asWritten(text);
  const near = question.nearMisses.find((n) => [n.text, ...n.aliases, ...urduForms(n)].some((form) => asWritten(form) === typed));
  if (!near) return null;
  const listed = question.answers.some((a) => [a.text, a.textAr, ...a.aliases, ...urduForms(a)].some((form) => !!form && asWritten(form) === typed));
  return listed ? null : near;
}

/** The forms in which an input is compared with the answers, and those in which it may be a slip of one. */
function formsOfInput(index: QuestionIndex, text: string): { probes: Probe[]; slips: Probe[] } {
  const probes = probesFor(text, index.stopwords);
  if (!index.urdu) return { probes, slips: probes };
  // An Arabic answer is not looked at more loosely for the question having its Urdu.
  const slips = probes[0].urdu ? probes : [...probes];
  const bare = urduWords(text, index.urdu.stopwords);
  if (bare.length && canonicalKey(bare) !== probes[0].canonical) probes.push({ ...makeProbe(text, bare), verbatim: "" });
  return { probes, slips };
}

/** The folded forms of an input that are looked for among the names of other things (Question.others). */
export function slipKeys(question: Question, input: string): string[] {
  return formsOfInput(indexQuestion(question, scriptOf(input)), input).slips.map((probe) => probe.loose);
}

export function validateAnswer(question: Question, input: string): ValidationResult {
  const text = input.trim().slice(0, MAX_ANSWER_LENGTH);
  if (!text) return { status: "empty" };
  const index = indexQuestion(question, scriptOf(text));
  const strict = question.strictSpelling;
  const { probes, slips } = strict ? { probes: probesFor(text, index.stopwords).slice(0, 1), slips: [] } : formsOfInput(index, text);
  if (!probes[0].canonical) return { status: "rejected", nearMiss: null };
  const ask = (answers: Answer[]): ValidationResult => ({ status: "ambiguous", answers });

  // A title that several books share is never right on its own, however well known one of them is.
  for (const probe of probes) {
    const books = sharing(index, probe.tokens);
    if (books) return titleAndAuthor(question, index, text) ?? ask(books);
  }
  const spelled = spelledAsNearMiss(question, text);
  if (spelled) return { status: "rejected", nearMiss: spelled };
  const urdu = strict ? null : index.urdu;
  for (const singular of [false, true]) {
    for (const probe of probes) {
      const exact = exactMatches(index.answers, probe, strict, singular);
      if (exact) return accepted(question, exact.targets, exact.method === "exact" && probe !== probes[0] ? "spelling" : exact.method);
    }
    for (const probe of probes) {
      const near = exactMatches(index.nearMisses, probe, strict, singular);
      if (near) return { status: "rejected", nearMiss: near.targets[0] };
    }
  }
  if (urdu) {
    const keys = urduKeys(text, urdu.stopwords);
    for (const verbs of [false, true]) {
      const said = urduMatches(urdu.answers, keys, verbs);
      if (index.books && needAuthor(said)) return ask(said);
      if (said.length === 1 || (said.length && !verbs)) return accepted(question, said, "spelling");
      if (said.length) break; // The verb left out would have told them apart.
      const near = urduMatches(urdu.nearMisses, keys, verbs);
      if (near.length) return { status: "rejected", nearMiss: near[0] };
    }
  }
  const authored = titleAndAuthor(question, index, text);
  if (authored) return authored;
  if (!strict && (index.answerKeywords.length || index.nearMissKeywords.length)) {
    const tokens = keywordTokens(text);
    const qualified = keywordMatches(index.nearMissKeywords, tokens);
    if (qualified.length) return { status: "rejected", nearMiss: qualified[0] };
    const described = keywordMatches(index.answerKeywords, tokens);
    if (described.length) return accepted(question, described, "keyword");
  }
  if (!strict) {
    const slip = (probe: Probe): ValidationResult | null => {
      const close = index.others.has(probe.loose) ? [] : closeEntries(index.answers, probe);
      if (!close.length) return null;
      const shared = close.map((e) => sharing(index, e.tokens)).find((books) => books);
      return shared ? ask(shared) : accepted(question, [...new Set(close.map((e) => e.target))], "close");
    };
    for (const probe of slips) {
      const close = slip(probe);
      if (close) return close;
    }
    for (const probe of slips) {
      const closeNear = closeMatches(index.nearMisses, probe);
      if (closeNear.length) return { status: "rejected", nearMiss: closeNear[0] };
    }
    // Last, the answer without blessings after the name, then fuller forms of a listed answer.
    const words = tokenizeWords(text, index.stopwords);
    const plain = withoutHonorifics(words);
    if (plain.length < words.length) {
      const bare = plain.map((w) => w.token);
      const probe = makeProbe(plain.map((w) => w.token).join(" "), bare);
      probe.verbatim = "";
      const exact = exactMatches(index.answers, probe, false) ?? exactMatches(index.answers, probe, false, true);
      if (exact) return accepted(question, exact.targets, "spelling");
      const near = exactMatches(index.nearMisses, probe, false);
      if (near) return { status: "rejected", nearMiss: near.targets[0] };
      const close = slip(probe);
      if (close) return close;
    }
    const fuller = fullerMatches(index, plain);
    if (fuller.length) return accepted(question, fuller, "fuller");
    if (namesPeople(question)) {
      const nearName = nameFormMatches(index.nearMisses, plain);
      if (nearName.length) return { status: "rejected", nearMiss: nearName[0] };
      const named = nameFormMatches(index.answers, plain);
      if (named.length) return accepted(question, named, "name");
    }
    // Too far off to be taken as read, but like nothing but a shared title: "Ahkam Sultania".
    const meant = index.books && nearestName(index, text);
    const shared = meant && sharing(index, meant.tokens);
    if (shared) return ask(shared);
  }
  return { status: "rejected", nearMiss: null };
}

/** Link words a player may leave out of a name ("Umar Khatab" for 'Umar ibn al-Khattab). */
const LINK_WORDS = new Set(["ibn", "bint", "ابن", "بن", "بنت"]);
/** Words a player may leave out when they are not the first word ("Sa'd Waqqas" for Sa'd ibn Abi Waqqas). */
const OPTIONAL_INNER = new Set(["abu", "abi"]);

/** Typos allowed in one word of a "Did you mean …?" suggestion. */
function wordEdits(word: string): number {
  // Short words get none: Abu Bakrah is not Abu Bakr, nor Hurayrah Hudhayfah.
  if (word.length <= 4) return 0;
  if (word.length <= 8) return 1;
  return 2;
}

/**
 * Typos spread over the words of a name, word by word and in order: each typed word is a
 * small misspelling of the listed word in its place, and every word of the listed name is
 * there except link words (ibn, bint) and an inner abu. Null if they don't line up.
 * Word by word, because people share most of a name: 'Abdullah ibn Zayd is not
 * 'Abdullah ibn Mas'ud, though the two differ in only a few letters.
 */
function wordwiseEdits(typed: readonly string[], listed: readonly string[]): number | null {
  const a = typed.filter((w) => !LINK_WORDS.has(w));
  const b = listed.filter((w) => !LINK_WORDS.has(w));
  if (b.length < 2 || a.length < 2) return null;
  let i = 0;
  let total = 0;
  for (let j = 0; j < b.length; j++) {
    const max = wordEdits(b[j]);
    const d = i < a.length ? editDistance(a[i], b[j], max) : Infinity;
    if (d <= max && (d === 0 || a[i][0] === b[j][0])) {
      total += d;
      i++;
    } else if (j > 0 && OPTIONAL_INNER.has(b[j])) {
      continue;
    } else {
      return null;
    }
  }
  return i === a.length ? total : null;
}

/**
 * For an answer that validateAnswer rejected with no near miss: the one listed answer it is
 * probably a misspelling of, too far off to accept without asking ("Did you mean …?").
 * Only for names of two or more words, matched word by word (wordwiseEdits). Null when
 * nothing lines up, when two answers (or an answer and a known wrong answer) line up equally
 * well, and on questions with strict spelling.
 */
export function suggestAnswer(question: Question, input: string): Answer | null {
  const text = input.trim().slice(0, MAX_ANSWER_LENGTH);
  if (!text || question.strictSpelling) return null;
  const nearest = nearestName(indexQuestion(question, scriptOf(text)), text)?.target;
  // A known wrong answer lines up best: say nothing rather than suggest it.
  return nearest && question.answers.includes(nearest as Answer) ? (nearest as Answer) : null;
}

/** The one name, of an answer or a near miss, that the text is a word-by-word misspelling of. */
function nearestName(index: QuestionIndex, text: string): Entry<Answer | NearMiss> | null {
  const typed = tokenize(text, index.stopwords).map(withoutGluedArticle).map(foldToken);
  if (typed.length < 2 || index.others.has(typed.join(""))) return null;
  let best = Infinity;
  let nearest: Entry<Answer | NearMiss> | null = null;
  let tied = false;
  for (const entries of [index.answers, index.nearMisses] as Entry<Answer | NearMiss>[][]) {
    for (const e of entries) {
      const d = wordwiseEdits(typed, e.tokens.map(foldToken));
      if (d === null) continue;
      if (d < best) {
        best = d;
        nearest = e;
        tied = false;
      } else if (d === best && e.target !== nearest?.target) {
        tied = true;
      }
    }
  }
  return tied ? null : nearest;
}
