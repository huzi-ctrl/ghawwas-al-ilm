// Every number that decides how a dive is scored lives here, so the rules can be read and
// tuned in one place. The game logic in src/lib reads these values; the tests check that
// they stay consistent (ordered thresholds, shares that add up to 1, and so on).
//
//   answer rarity → answer grade → points → dive total → descent (metres) → depth stage → pearl
//                 ↘ average grade of the answers that scored → scholarly rank
//                                          ↘ career points → career rank (src/lib/progression.ts)

/** Questions in one dive. */
export const QUESTIONS_PER_DIVE = 7;
/** Seconds to read a question before the answer box opens, and seconds of breath to answer. */
export const READ_SECONDS = 3;
export const ANSWER_SECONDS = 25;
/** The start of each dive, before the first question shows: the diver steps off the dhow and goes over the side. */
export const DIVE_INTRO_MS = 1800;

/**
 * Tries one question takes that are not accepted: wrong answers, and answers not on its list.
 * While breath remains a player may try again; the last try ends the question (a wrong one as
 * not accepted, an unlisted one kept for review), so the breath cannot be spent spraying guesses.
 */
export const MAX_UNLISTED_TRIES = 3;

// ── Answer grades ──────────────────────────────────────────────────────────────────────────
// Every accepted answer gets one of six grades from how rare it is. The titles are game
// labels, not scholarly qualifications (see src/lib/titles.ts for the exact wording).

export type TitleId = "layman" | "talib" | "alim" | "mufti" | "muftiAmm" | "shaykhAlIslam";

/** From the most common answers to the rarest: Layman, Student of Knowledge, Scholar, Mufti, Grand Mufti, Shaykh al-Islam. */
export const GRADE_ORDER: readonly TitleId[] = ["layman", "talib", "alim", "mufti", "muftiAmm", "shaykhAlIslam"];

/** Points for an answer of each grade. */
export const GRADE_POINTS: Record<TitleId, number> = {
  layman: 5,
  talib: 10,
  alim: 25,
  mufti: 50,
  muftiAmm: 75,
  shaykhAlIslam: 100,
};

// ── Rarity ─────────────────────────────────────────────────────────────────────────────────
// Rarity is a fixed judgement, made once for each answer and never changed by how players
// answer. Every answer in the bank carries a level from 1 to 6, judged when the answer was
// written (content/README.md says how), and level N is the Nth grade: 1 Layman … 6 Shaykh
// al-Islam. The same answer is always worth the same points.
//
// An answer accepted after the bank was written (by the answer checker or a reviewer) is given
// its level once, when it is accepted: the checker's judgement, a reviewer's, or this level.
export const NEW_ANSWER_DEFAULT_LEVEL = 5;
// Answers borrowed from another question (an `include:` line in the content) are at least this
// rare in the question that borrows them: naming a Hanafi manual for "a book of fiqh" is a
// deeper answer than naming it for "a book of Hanafi fiqh".
export const INCLUDED_ANSWER_MIN_LEVEL = 5;

// ── Descent ────────────────────────────────────────────────────────────────────────────────
/** Metres the diver sinks for each point: 50 m for a Layman answer, 1,000 m for Shaykh al-Islam. */
export const METRES_PER_POINT = 10;

// ── Scholarly rank ─────────────────────────────────────────────────────────────────────────
// A dive's scholarly rank is the average grade of its answers that scored: Layman counts 1,
// Student of Knowledge 2, up to Shaykh al-Islam 6, rounded to the nearest title (halves round
// up). Missed, wrong, skipped and awaiting-review answers do not count. It says how rare the
// answers were, not how many there were: the pearl rewards the total.

// ── Depth stages and pearls ────────────────────────────────────────────────────────────────
export type StageId = "shallows" | "banks" | "reefs" | "deep" | "darkness" | "shoreless";

/**
 * Where each stage of the sea begins, in metres below the surface. The dive's total decides how
 * deep it goes (10 m a point), so these are also the score bands for the pearl:
 * 0, 60, 150, 250, 350 and 600 points.
 */
export const STAGE_STARTS: Record<StageId, number> = {
  shallows: 0,
  banks: 600,
  reefs: 1_500,
  deep: 2_500,
  darkness: 3_500,
  shoreless: 6_000,
};

// ── Career rank (long-term, kept between visits) ───────────────────────────────────────────
/** Career points needed for each rank. Practice dives count at half, capped per day. */
export const CAREER_RANK_MIN_POINTS: Record<TitleId, number> = {
  layman: 0,
  talib: 300,
  alim: 1_500,
  mufti: 6_000,
  muftiAmm: 20_000,
  shaykhAlIslam: 75_000,
};
export const PRACTICE_CAREER_SHARE = 0.5;
export const PRACTICE_CAREER_DAILY_CAP = 150;

// ── Answer checking (when a backend is configured) ─────────────────────────────────────────
/** How long the game waits for the answer checker before treating the answer as awaiting review. */
export const CHECK_TIMEOUT_MS = 26_000;
