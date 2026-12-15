// Challenge links: a dive's questions and score in the address (#challenge=…&score=…), so a
// friend can dive the same questions as a practice dive and see whose answers went deeper.
// Nothing is sent to a server; the link carries everything.

import { MAX_SCORE, QUESTIONS_PER_GAME } from "./scoring";

export interface Challenge {
  /** The questions, in the order they were asked. */
  questionIds: string[];
  /** What the challenger scored, or null if the link did not say. */
  points: number | null;
}

const ID = /^[a-z0-9-]{1,80}$/;

/** The address fragment for a challenge: "#challenge=id.id.id&score=350". */
export function challengeHash(questionIds: readonly string[], points: number): string {
  return `#challenge=${questionIds.join(".")}&score=${Math.round(points)}`;
}

/** The full link to send a friend. */
export function challengeLink(origin: string, path: string, questionIds: readonly string[], points: number): string {
  return `${origin}${path}${challengeHash(questionIds, points)}`;
}

/**
 * The challenge in an address fragment, if it is one: up to seven different questions that
 * `isAskable` knows (unknown or retired questions make the link unusable), and a score from 0
 * to the most a dive can score.
 */
export function parseChallenge(hash: string, isAskable: (id: string) => boolean): Challenge | null {
  if (!hash.startsWith("#challenge=")) return null;
  const params = new URLSearchParams(hash.slice(1));
  const ids = (params.get("challenge") ?? "").split(".").filter(Boolean);
  if (ids.length === 0 || ids.length > QUESTIONS_PER_GAME || new Set(ids).size !== ids.length) return null;
  if (!ids.every((id) => ID.test(id) && isAskable(id))) return null;
  const score = Number(params.get("score"));
  const points = params.has("score") && Number.isInteger(score) && score >= 0 && score <= MAX_SCORE ? score : null;
  return { questionIds: ids, points };
}

/** Whether a finished dive can be sent as a challenge: today's daily dive cannot, so it is not spoiled for anyone. */
export function canChallenge(dive: { mode: "daily" | "practice"; diveNumber: number | null }, today: number): boolean {
  return dive.mode === "practice" || (dive.diveNumber !== null && dive.diveNumber < today);
}
