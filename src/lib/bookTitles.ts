// What a book is called and who wrote it, read from its answer, so that a title two books share can
// ask the player for the author (validation.ts). The question files write such a book as
// "Al-Kafi of Ibn Qudamah" or "Al-Fusul (Ibn 'Aqil)", or give the author in its note ("By Ibn Qudamah (d. 620)").

import { AUTHOR_AR, AUTHOR_OF } from "./bookAuthors";
import type { Answer, Question } from "./questions";

/** Questions outside the books category whose answers are books. */
const OTHER_BOOK_QUESTIONS = new Set(["hadith-collections", "hadith-commentaries", "arabic-dictionaries", "arabic-grammar-books", "history-science-books"]);

export function isBookQuestion(question: Pick<Question, "id" | "category">): boolean {
  // The forty books inside the Ihya' are all al-Ghazali's.
  return (question.category === "books" && question.id !== "books-ihya") || OTHER_BOOK_QUESTIONS.has(question.id);
}

const ARABIC = /[؀-ۿ]/;
/** The author at the end of a book's own name: "… of Ibn Qudamah", "… (Ibn 'Aqil)". */
const TAIL = /\s+(?:of\s+(\S.*)|\(([^)]+)\))$/;
/** The same in Arabic and Urdu: "… لابن قدامة", "… للغزالي". */
const TAIL_AR = /\s+ل(\S+(?:\s+(?!ل)\S+)*)$/u;
/** Where the rest of a long Arabic title begins: "المحرر في الفقه" is called "المحرر". */
const REST_AR = /\s+(?:في|فی|على|علیٰ|عن|شرح)\s.*$/u;

/**
 * The Arabic for the title a book's own name gives in English: "المبسوط" for "Al-Mabsut". Null when its
 * Arabic name is a longer one.
 */
export function arabicTitle(answer: Answer): string | null {
  if (!answer.textAr) return null;
  const size = length(bareName(answer).replace(/^Kitab /, ""));
  const whole = TAIL.test(answer.text) ? answer.textAr.replace(TAIL_AR, "") : answer.textAr;
  return [whole, answer.textAr.replace(REST_AR, "")].find((form) => length(form.replace(/^كتاب /u, "")) === size) ?? null;
}

/** A book's own name without the author at its end. */
export function bareName(answer: Answer): string {
  return answer.text.replace(TAIL, "");
}

/** How many words a title has, without its article and "wa" (joined to the next word in Arabic). */
const length = (title: string) => title.split(/\s+/).filter((w) => !/^(al|the|wa)$/i.test(w)).length;

const words = (text: string) => text.toLowerCase().replace(/['’‘`]/g, "").split(/[^\p{L}]+/u).filter((w) => w.length > 2);

/** The author's name as the answer's note gives it, or null. */
function noteAuthor(answer: Answer): string | null {
  if (answer.archive) return null;
  return /\bby ([^(,;.]+)/i.exec(answer.note ?? "")?.[1].trim() ?? null;
}

/** Every way the answer names the book's author; empty when it does not say. */
export function authorNames(answer: Answer): string[] {
  const tail = TAIL.exec(answer.text);
  const named = tail?.[1] ?? tail?.[2];
  const arabic = named
    ? [answer.textAr, answer.textUr].flatMap((form) => {
        const bracketed = /\(([^)]+)\)$/.exec(form ?? "")?.[1];
        if (bracketed) return [bracketed];
        const own = TAIL_AR.exec(form ?? "")?.[1];
        // "للغزالي" is written for "ل" and "الغزالي".
        return own ? [own.replace(/^ل/u, "ال")] : [];
      })
    : [];
  const english = [named, noteAuthor(answer)].filter((name): name is string => !!name);
  if (!english.length && !answer.archive && AUTHOR_OF[answer.id]) english.push(AUTHOR_OF[answer.id]);
  return [...new Set([...english, ...arabic, ...english.flatMap((name) => AUTHOR_AR[name] ?? [])])];
}

/** The year the author died, where the note gives it: two authors of one name are told apart by it. */
export function authorDied(answer: Answer): string | null {
  return /\bd\.(?: c\.| about| after)? (\d+)/.exec(answer.note ?? "")?.[1] ?? null;
}

/** The book's names, each also without its author: what a player may type as its bare title. */
export function titleForms(answer: Answer): string[] {
  const forms = [answer.text, answer.textAr, ...answer.aliases, answer.textUr, ...(answer.aliasesUr ?? [])].filter((form): form is string => !!form);
  const named = TAIL.exec(answer.text);
  const short = named ? length(answer.text.slice(0, named.index)) : 0;
  const author = new Set(words(authorNames(answer).join(" ")));
  const bare = forms.flatMap((form) => {
    if (ARABIC.test(form)) {
      const lead = form.replace(REST_AR, "");
      return named ? [form.replace(TAIL_AR, ""), ...(length(lead) === short ? [lead] : [])] : [];
    }
    const tail = TAIL.exec(form);
    if (!tail) return [];
    // In another name the words after "of" may belong to the title: "History of Baghdad".
    const own = form === answer.text || words(tail[1] ?? tail[2]).every((w) => author.has(w));
    return own ? [form.slice(0, tail.index)] : [];
  });
  return [...new Set([...forms, ...bare])];
}
