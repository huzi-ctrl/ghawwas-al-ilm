// Live multiplayer, String of Pearls (عِقد اللؤلؤ): divers take turns threading pearls (right
// answers) onto one shared string, a hot-potato game for a private room of 2–10 divers.
//
// Everyone gets the same question. Players take turns, each naming a different right answer under
// one shared breath meter; if the breath runs out on your turn you lose a breath (a life). The last
// diver with breath left wins. Answers score their rarity as in a dive, and a Shaykh al-Islam
// answer gives a breath back. The question changes after every diver still in has had a few turns.
//
// This module is the room's rules only, pure and tested. The room itself (worker/room.ts, a
// Durable Object) holds the state, talks to the players over WebSockets, runs the timer, and asks
// the answer checker about answers that are not on the list (pausing the breath while it waits).

import type { Answer, Question } from "./questions";
import { rarityOf } from "./rarity";
import { validateAnswer } from "./validation";
import type { GradeId } from "./grades";

export const ROOM_MIN_PLAYERS = 2;
export const ROOM_MAX_PLAYERS = 10;
export const ROOM_START_LIVES = 2;
export const ROOM_MAX_LIVES = 3;
/** Breath for one turn; longer in an easy room (easy mode, src/lib/easy.ts). */
export const ROOM_TURN_MS = 15_000;
export const ROOM_EASY_TURN_MS = 25_000;
/** Each diver still in has this many turns on one question before the next question. */
export const ROOM_TURNS_PER_DIVER = 3;
/** The longest a live check may hold the breath; past it the answer does not count this time. */
export const ROOM_CHECK_CAP_MS = 6_000;
export const ROOM_FEED_LENGTH = 30;
export const NAME_MAX = 20;

export interface RoomPlayer {
  id: string;
  name: string;
  lives: number;
  points: number;
  connected: boolean;
  /** Out of breath for good. */
  out: boolean;
}

export type FeedItem =
  | { kind: "accepted"; playerId: string; text: string; grade: GradeId; points: number; checked: boolean }
  | { kind: "rejected"; playerId: string; text: string; reason: string }
  | { kind: "repeat"; playerId: string; text: string }
  | { kind: "timeout"; playerId: string; livesLeft: number }
  | { kind: "breathBack"; playerId: string }
  | { kind: "newQuestion"; questionId: string }
  | { kind: "checkTooSlow"; playerId: string; text: string };

export interface RoomState {
  code: string;
  phase: "lobby" | "playing" | "finished";
  hostId: string | null;
  players: RoomPlayer[];
  /** Question ids in the order they will be asked (dealt at the start). */
  deck: string[];
  questionId: string | null;
  /** Answer ids already given for the current question. */
  used: string[];
  /** Turns taken on the current question. */
  questionTurns: number;
  /** Whose turn it is (a player id). */
  turnId: string | null;
  /** When the current turn's breath runs out; null while paused for a check. */
  turnEndsAt: number | null;
  /** Breath left on the turn while paused for a check. */
  pausedLeft: number | null;
  /** The answer being checked, while the breath is paused for it. */
  checking: { playerId: string; text: string; startedAt: number } | null;
  /** Whether this turn's one paused check has been used. */
  checkedThisTurn: boolean;
  feed: FeedItem[];
  winnerId: string | null;
  /** Breath for one turn in this room (ROOM_TURN_MS, or ROOM_EASY_TURN_MS in an easy room). */
  turnMs: number;
  /** Changes on every move, so clients and the server can tell states apart. */
  version: number;
}

export function newRoom(code: string, turnMs = ROOM_TURN_MS): RoomState {
  return {
    turnMs,
    code,
    phase: "lobby",
    hostId: null,
    players: [],
    deck: [],
    questionId: null,
    used: [],
    questionTurns: 0,
    turnId: null,
    turnEndsAt: null,
    pausedLeft: null,
    checking: null,
    checkedThisTurn: false,
    feed: [],
    winnerId: null,
    version: 0,
  };
}

const bump = (s: RoomState, patch: Partial<RoomState>): RoomState => ({ ...s, ...patch, version: s.version + 1 });
const feed = (s: RoomState, item: FeedItem): FeedItem[] => [...s.feed, item].slice(-ROOM_FEED_LENGTH);
export const alive = (s: Pick<RoomState, "players">): RoomPlayer[] => s.players.filter((p) => !p.out);

/** A nickname as shown in the room: trimmed, single spaces, at most NAME_MAX characters. */
export function cleanName(name: unknown): string {
  return typeof name === "string" ? name.replace(/\s+/g, " ").trim().slice(0, NAME_MAX) : "";
}

/** A player joins (or comes back). Only in the lobby can a new player join. */
export function join(s: RoomState, id: string, name: string): { state: RoomState; error?: "full" | "started" | "no_name" } {
  const existing = s.players.find((p) => p.id === id);
  if (existing) {
    const players = s.players.map((p) => (p.id === id ? { ...p, connected: true, name: name || p.name } : p));
    return { state: bump(s, { players, hostId: s.hostId ?? id }) };
  }
  if (!name) return { state: s, error: "no_name" };
  if (s.phase !== "lobby") return { state: s, error: "started" };
  if (s.players.length >= ROOM_MAX_PLAYERS) return { state: s, error: "full" };
  // Two players may not share a name: the second gets a number.
  let unique = name;
  for (let n = 2; s.players.some((p) => p.name.toLowerCase() === unique.toLowerCase()); n++) unique = `${name.slice(0, NAME_MAX - 3)} ${n}`;
  const player: RoomPlayer = { id, name: unique, lives: ROOM_START_LIVES, points: 0, connected: true, out: false };
  return { state: bump(s, { players: [...s.players, player], hostId: s.hostId ?? id }) };
}

/** A player's connection dropped (they may come back) or they left the lobby for good. */
export function disconnect(s: RoomState, id: string, now: number): RoomState {
  if (s.phase === "lobby") {
    const players = s.players.filter((p) => p.id !== id);
    return bump(s, { players, hostId: s.hostId === id ? (players[0]?.id ?? null) : s.hostId });
  }
  // During a game a diver who drops out keeps their seat (they may come back); while away, their
  // turns run out like anyone's.
  void now;
  const players = s.players.map((p) => (p.id === id ? { ...p, connected: false } : p));
  const hostId = s.hostId === id ? (players.find((p) => p.connected)?.id ?? s.hostId) : s.hostId;
  return bump(s, { players, hostId });
}

/** The host starts the game with a dealt deck of question ids. */
export function start(s: RoomState, byId: string, deck: string[], now: number): { state: RoomState; error?: "not_host" | "too_few" | "started" } {
  if (s.phase !== "lobby") return { state: s, error: "started" };
  if (byId !== s.hostId) return { state: s, error: "not_host" };
  if (s.players.length < ROOM_MIN_PLAYERS) return { state: s, error: "too_few" };
  const [first, ...rest] = deck;
  const state = bump(s, {
    phase: "playing",
    deck: rest,
    questionId: first,
    used: [],
    questionTurns: 0,
    turnId: s.players[0].id,
    turnEndsAt: now + s.turnMs,
    pausedLeft: null,
    checking: null,
    checkedThisTurn: false,
    feed: [{ kind: "newQuestion", questionId: first }],
    winnerId: null,
    players: s.players.map((p) => ({ ...p, lives: ROOM_START_LIVES, points: 0, out: false })),
  });
  return { state };
}

/** The next diver still in, after `id`. */
function nextAlive(s: RoomState, id: string): string | null {
  const ring = s.players;
  const at = ring.findIndex((p) => p.id === id);
  for (let i = 1; i <= ring.length; i++) {
    const p = ring[(at + i) % ring.length];
    if (!p.out) return p.id;
  }
  return null;
}

/** Ends the game if one diver or none is left; otherwise unchanged. */
function maybeEnd(s: RoomState, now: number): RoomState {
  if (s.phase !== "playing") return s;
  const left = alive(s);
  if (left.length > 1) return s;
  const winnerId = left[0]?.id ?? [...s.players].sort((a, b) => b.points - a.points)[0]?.id ?? null;
  void now;
  return bump(s, { phase: "finished", turnId: null, turnEndsAt: null, pausedLeft: null, checking: null, winnerId });
}

/** Passes the turn on: a new question when everyone still in has had their turns on this one. */
function passTurn(s: RoomState, now: number): RoomState {
  const ended = maybeEnd(s, now);
  if (ended.phase !== "playing") return ended;
  const questionTurns = s.questionTurns + 1;
  let patch: Partial<RoomState> = {};
  if (questionTurns >= alive(s).length * ROOM_TURNS_PER_DIVER && s.deck.length > 0) {
    const [next, ...rest] = s.deck;
    patch = { questionId: next, deck: rest, used: [], questionTurns: 0, feed: feed(s, { kind: "newQuestion", questionId: next }) };
  } else {
    patch = { questionTurns };
  }
  return bump(s, {
    ...patch,
    turnId: s.turnId ? nextAlive(s, s.turnId) : null,
    turnEndsAt: now + s.turnMs,
    pausedLeft: null,
    checking: null,
    checkedThisTurn: false,
  });
}

/** Scores an accepted answer: points by rarity, a breath back for a Shaykh al-Islam answer. */
function scored(s: RoomState, playerId: string, answer: Pick<Answer, "id" | "text" | "level">, checked: boolean, now: number): RoomState {
  const { grade, points } = rarityOf(answer);
  let items = feed(s, { kind: "accepted", playerId, text: answer.text, grade, points, checked });
  const players = s.players.map((p) => {
    if (p.id !== playerId) return p;
    const back = grade === "shaykhAlIslam" && p.lives < ROOM_MAX_LIVES;
    if (back) items = [...items, { kind: "breathBack" as const, playerId }].slice(-ROOM_FEED_LENGTH);
    return { ...p, points: p.points + points, lives: back ? p.lives + 1 : p.lives };
  });
  return passTurn({ ...s, players, used: [...s.used, answer.id], feed: items }, now);
}

export type SubmitOutcome =
  | { kind: "ignored" }
  | { kind: "done"; state: RoomState }
  /** Not on the list: the room asks the checker. `paused` says whether the breath is held meanwhile. */
  | { kind: "check"; state: RoomState; paused: boolean };

/** A player's answer on their turn. */
export function submit(s: RoomState, playerId: string, text: string, question: Question, now: number): SubmitOutcome {
  if (s.phase !== "playing" || s.turnId !== playerId || s.checking || s.turnEndsAt === null || now >= s.turnEndsAt) return { kind: "ignored" };
  const input = text.trim().slice(0, 80);
  if (!input) return { kind: "ignored" };
  const verdict = validateAnswer(question, input);
  if (verdict.status === "accepted") {
    if (s.used.includes(verdict.answer.id)) return { kind: "done", state: bump(s, { feed: feed(s, { kind: "repeat", playerId, text: verdict.answer.text }) }) };
    return { kind: "done", state: scored(s, playerId, verdict.answer, false, now) };
  }
  if (verdict.status === "rejected" && verdict.nearMiss) {
    return { kind: "done", state: bump(s, { feed: feed(s, { kind: "rejected", playerId, text: input, reason: verdict.nearMiss.note }) }) };
  }
  if (verdict.status === "empty") return { kind: "ignored" };
  // Unknown: the first such answer on a turn holds the breath while it is checked; later ones don't.
  if (!s.checkedThisTurn) {
    return {
      kind: "check",
      paused: true,
      state: bump(s, { checking: { playerId, text: input, startedAt: now }, pausedLeft: s.turnEndsAt - now, turnEndsAt: null, checkedThisTurn: true }),
    };
  }
  return { kind: "check", paused: false, state: s };
}

export type CheckVerdict =
  | { kind: "accepted"; answer: Pick<Answer, "id" | "text" | "level"> }
  | { kind: "rejected"; reason: string }
  /** The checker could not decide, or took longer than ROOM_CHECK_CAP_MS. */
  | { kind: "unknown"; tooSlow: boolean };

/**
 * The checker's verdict on an answer `playerId` gave as `text`. `paused` is what submit said: a
 * paused check resumes the breath; an unpaused one only counts if it is still that player's turn.
 */
export function checked(s: RoomState, playerId: string, text: string, verdict: CheckVerdict, paused: boolean, now: number): RoomState {
  if (s.phase !== "playing" || s.turnId !== playerId) return s;
  if (paused && s.checking?.text !== text) return s;
  // Resume the breath where it was (a paused check) or leave it running (an unpaused one).
  const resumed: RoomState = paused ? { ...s, checking: null, turnEndsAt: now + (s.pausedLeft ?? 0), pausedLeft: null } : s;
  if (!paused && (resumed.turnEndsAt === null || now >= resumed.turnEndsAt)) return s;
  if (verdict.kind === "accepted") {
    if (resumed.used.includes(verdict.answer.id)) return bump(resumed, { feed: feed(resumed, { kind: "repeat", playerId, text: verdict.answer.text }) });
    return scored(resumed, playerId, verdict.answer, true, now);
  }
  if (verdict.kind === "rejected") return bump(resumed, { feed: feed(resumed, { kind: "rejected", playerId, text, reason: verdict.reason }) });
  return bump(resumed, { feed: feed(resumed, verdict.tooSlow ? { kind: "checkTooSlow", playerId, text } : { kind: "rejected", playerId, text, reason: "" }) });
}

/** The breath ran out on the current turn: that diver loses a breath, and the turn passes. */
export function timeout(s: RoomState, now: number): RoomState {
  if (s.phase !== "playing" || s.turnEndsAt === null || now < s.turnEndsAt || !s.turnId) return s;
  const id = s.turnId;
  const players = s.players.map((p) => (p.id === id ? { ...p, lives: p.lives - 1, out: p.lives - 1 <= 0 } : p));
  const livesLeft = players.find((p) => p.id === id)?.lives ?? 0;
  return passTurn({ ...s, players, feed: feed(s, { kind: "timeout", playerId: id, livesLeft }) }, now);
}

/** The host starts another game in the same room, keeping its players. */
export function rematch(s: RoomState, byId: string): RoomState {
  if (s.phase !== "finished" || byId !== s.hostId) return s;
  const players = s.players.filter((p) => p.connected).map((p) => ({ ...p, lives: ROOM_START_LIVES, points: 0, out: false }));
  return bump(newRoom(s.code, s.turnMs), { players, hostId: s.hostId });
}

/** What a player sees: everything but the questions still to come. */
export type RoomView = Omit<RoomState, "deck"> & { questionsLeft: number; you: string };

export function viewFor(s: RoomState, playerId: string): RoomView {
  const { deck, ...rest } = s;
  return { ...rest, questionsLeft: deck.length, you: playerId };
}
