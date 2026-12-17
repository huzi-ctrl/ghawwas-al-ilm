// The arithmetic of the rarity check (scripts/rarity-check.mjs): given how famous each answer
// to a question is (Wikipedia page views), which level would it have if the question kept its
// own mix of levels, and which answers are far from that. Advisory only: it suggests, a person
// decides, and nothing here changes the bank.

export interface RarityItem {
  id: string;
  level: number;
  /** Page views of the answer's article, or null when no article was found. */
  views: number | null;
}

export interface Mismatch {
  id: string;
  level: number;
  suggested: number;
  views: number;
  /** Share of this question's answers (with an article) that are more viewed: 0 = the most famous. */
  rank: number;
}

/**
 * The level each answer with views would have if the answers were ordered by views and the
 * question kept as many answers at each level as it has now (among those with views).
 */
export function expectedLevels(items: readonly RarityItem[]): Map<string, number> {
  const known = items.filter((i): i is RarityItem & { views: number } => i.views !== null);
  const levels = known.map((i) => i.level).sort((a, b) => a - b);
  const byViews = [...known].sort((a, b) => b.views - a.views || a.level - b.level);
  const out = new Map<string, number>();
  byViews.forEach((item, i) => out.set(item.id, levels[i]));
  return out;
}

/** Answers whose level is at least `minGap` from the level their views suggest, worst first. */
export function findMismatches(items: readonly RarityItem[], minGap = 2): Mismatch[] {
  const expected = expectedLevels(items);
  const known = items.filter((i) => i.views !== null);
  const sorted = [...known].sort((a, b) => b.views! - a.views!);
  const out: Mismatch[] = [];
  for (const item of known) {
    const suggested = expected.get(item.id)!;
    if (Math.abs(suggested - item.level) < minGap) continue;
    const rank = known.length > 1 ? sorted.findIndex((s) => s.id === item.id) / (known.length - 1) : 0;
    out.push({ id: item.id, level: item.level, suggested, views: item.views!, rank });
  }
  return out.sort((a, b) => Math.abs(b.suggested - b.level) - Math.abs(a.suggested - a.level) || b.views - a.views);
}

/**
 * The level an answer not on the list (one the checker accepted) would fit among a question's
 * listed answers: the commonest level of the three listed answers nearest to it in views
 * (compared on a log scale), or the nearest one's when all three differ. Null when nothing
 * can be compared.
 */
export function placeAmong(views: number | null, listed: readonly RarityItem[]): number | null {
  if (views === null) return null;
  const known = listed.filter((i): i is RarityItem & { views: number } => i.views !== null);
  if (known.length === 0) return null;
  const log = (v: number) => Math.log10(v + 1);
  const nearest = [...known].sort((a, b) => Math.abs(log(a.views) - log(views)) - Math.abs(log(b.views) - log(views))).slice(0, 3);
  const counts = new Map<number, number>();
  for (const n of nearest) counts.set(n.level, (counts.get(n.level) ?? 0) + 1);
  const [top, count] = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  // No two of the three agree: the nearest one decides.
  return count > 1 ? top : nearest[0].level;
}

/** Lower-cased words of a name, without articles and punctuation, for the article guard. */
export function nameWords(text: string): Set<string> {
  return new Set(
    text
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/['’‘`ʿʾ]/g, "")
      .split(/[^\p{L}\p{N}]+/u)
      .map((w) => w.replace(/^(al|el|ad|an|ar|as|ash|at|az)(?=[a-z]{3,})/, ""))
      .filter((w) => w.length >= 3 && !["the", "and", "ibn", "bin", "abu", "abi", "bint", "umm", "al", "of"].includes(w))
  );
}

/** Words too general to tie an article to an answer ("Tafsir …", "… of the Qur'an"). */
const GENERIC = new Set(["tafsir", "quran", "kuran", "kitab", "sharh", "book", "books", "imam", "shaykh", "sheikh", "surah", "surat", "list", "works", "islam", "islamic"]);

function distinctive(text: string): Set<string> {
  return new Set([...nameWords(text.replace(/\([^)]*\)/g, " "))].filter((w) => !GENERIC.has(w)));
}

/**
 * Whether a Wikipedia article title names the answer (in one of its spellings): most of the
 * answer's distinctive words are in the title, and most of the title's are in the answer. So
 * "Tafsir Ibn Wahb" does not land on "Amina bint Wahb", nor "Fath al-Qadir" on "Abdul Qadir
 * Gilani"; a note in brackets ("Safar (month)") is ignored.
 */
export function titleMatches(title: string, forms: readonly string[]): boolean {
  const t = distinctive(title);
  if (t.size === 0) return false;
  return forms.some((f) => {
    const a = distinctive(f);
    if (a.size === 0) return false;
    const shared = [...a].filter((w) => t.has(w)).length;
    return shared / a.size >= 0.6 && shared / t.size >= 0.6;
  });
}
