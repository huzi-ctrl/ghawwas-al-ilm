// Easy mode: one switch in the menu (Settings), for players new to the subject. With it on, the
// daily dive and practice draw only from the easy questions, the breath is longer, and the
// results are kept apart from normal play (own daily dive, streak and comparison; half rank
// points, like practice). Scoring is unchanged, so a rare answer still dives deep.

/** Seconds to read a question, and of breath to answer it, in easy mode (normal: 3 and 25). */
export const EASY_READ_SECONDS = 5;
export const EASY_ANSWER_SECONDS = 40;

/** A question is easy when at least this many of its answers are Layman or Student of Knowledge. */
export const EASY_MIN_COMMON_ANSWERS = 10;

/**
 * Specialist subjects, never easy however many common answers they have: technical terms of
 * hadith, usul, tajwid, the Qur'an sciences and Arabic grammar, rhetoric and prosody, and the
 * books of the specialists.
 */
export const EASY_EXCLUDED = new Set([
  "arabic-prosody",
  "arabic-balaghah",
  "arabic-grammar-terms",
  "arabic-grammar-books",
  "arabic-grammarians",
  "hadith-terms",
  "hadith-transmission-terms",
  "hadith-jarh-wa-tadil",
  "hadith-book-genres",
  "books-usul",
  "books-rijal",
  "books-matns",
  "books-sharh",
  "fiqh-rulings",
  "fiqh-legal-maxims",
  "quran-tajwid",
  "quran-ulum-terms",
]);

/** Questions about when someone lived are for players who know the dates, however famous the answers. */
const DATED = /^(scholars-died|books-century)-/;

interface EasyCandidate {
  id: string;
  retired?: boolean;
  answers: readonly { level: number; archive?: unknown }[];
}

/** Whether a question belongs to easy mode: by rule, so new questions join when they qualify. */
export function isEasyQuestion(q: EasyCandidate): boolean {
  if (q.retired || EASY_EXCLUDED.has(q.id) || DATED.test(q.id)) return false;
  return q.answers.filter((a) => !a.archive && a.level <= 2).length >= EASY_MIN_COMMON_ANSWERS;
}

/** The id a finished daily dive is kept under: easy dives apart from normal ones. */
export function dailyDiveId(dive: number, easy: boolean): string {
  return easy ? `easy-${dive}` : `daily-${dive}`;
}
