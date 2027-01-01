// Live multiplayer, Halaqa (الحلقة, the study circle): a private room of 2–10 divers who all answer
// the same questions at the same time.
//
// The host picks the settings in the lobby: how many questions (5, 10 or 15), how long each one
// lasts, and whether to ask easy questions. Then each question is put to everyone at once. Each
// diver answers in private and has ROOM_TRIES tries at a right answer. A right answer scores its
// rarity as in a dive, and the first right answers, by when they were sent, get a speed bonus
// (SPEED_BONUS: first, second, third). When the time is up, or everyone has answered, all the
// answers are shown; after the last question the totals decide the winner.
//
// This module is the room's rules only, pure and tested. The room itself (worker/room.ts, a
// Durable Object) holds the state, talks to the players over WebSockets, runs the timers, and asks
// the answer checker about answers that are not on the list.

import { MAX_UNLISTED_TRIES } from "../config/rules";
import type { GradeId } from "./grades";
import type { Answer, Question } from "./questions";
import { cleanName as cleanChosenName } from "./names";
import { rarityOf } from "./rarity";
import { validateReply } from "./validation";

export const ROOM_MIN_PLAYERS = 2;
export const ROOM_MAX_PLAYERS = 10;
/** How many questions a game can have. */
export const ROOM_QUESTION_COUNTS = [5, 10, 15] as const;
/** How many seconds each question can last. */
export const ROOM_SECONDS = [20, 30, 45, 60] as const;
/** Wrong answers a diver may give on one question before they are out of tries for it. */
export const ROOM_TRIES = MAX_UNLISTED_TRIES;
/** Bonus points for the first, second and third right answers on a question. */
export const SPEED_BONUS = [15, 10, 5] as const;
/** How long everyone's answers are shown before the next question. */
export const ROOM_REVEAL_MS = 8_000;
/** How long past the end of a question a live check may still count. */
export const ROOM_CHECK_CAP_MS = 6_000;
export const NAME_MAX = 20;

export interface RoomSettings {
  questions: number;
  seconds: number;
  easy: boolean;
}

export function defaultSettings(easy = false): RoomSettings {
  return { questions: 10, seconds: easy ? 45 : 30, easy };
}

/**
 * The questions a room can be asked: those of the schedule's days still to come, without the ones
 * in today's daily dives, normal or easy, whose answers a room would give away.
 */
export function roomQuestions(schedule: { dives: string[][]; easy?: string[][] }, today: number, easy: boolean): string[] {
  const days = easy && schedule.easy?.length ? schedule.easy : schedule.dives;
  const open = new Set([...(schedule.dives[today - 1] ?? []), ...(schedule.easy?.[today - 1] ?? [])]);
  const pool = (from: string[][]) => [...new Set(from.flat())].filter((id) => !open.has(id));
  const ahead = pool(days.slice(today));
  return ahead.length ? ahead : pool(days);
}

/** Settings as sent by a player, made safe: anything not offered falls back to the current value. */
export function cleanSettings(raw: unknown, current: RoomSettings): RoomSettings {
  const r = (raw ?? {}) as Partial<Record<keyof RoomSettings, unknown>>;
  const pick = <T extends number>(value: unknown, allowed: readonly T[], fallback: number) =>
    allowed.includes(value as T) ? (value as number) : fallback;
  return {
    questions: pick(r.questions, ROOM_QUESTION_COUNTS, current.questions),
    seconds: pick(r.seconds, ROOM_SECONDS, current.seconds),
    easy: typeof r.easy === "boolean" ? r.easy : current.easy,
  };
}

export interface RoomPlayer {
  id: string;
  name: string;
  points: number;
  connected: boolean;
}

/** A wrong try, seen only by the diver who made it. */
export interface WrongTry {
  text: string;
  reason: string;
  /** The reason in Arabic and in Urdu, when there is one. */
  reasonAr?: string | null;
  reasonUr?: string | null;
  /** The reason is the question's own note on a near miss (in English, with Arabic and Urdu versions). */
  nearMiss?: boolean;
  /** The checker could not answer in time. */
  tooSlow?: boolean;
  /** The checker could not tell (or could not be asked): a try, but not called wrong. */
  unsure?: boolean;
}

/** One diver's answering on the current question. */
export interface Entry {
  playerId: string;
  status: "thinking" | "right" | "out";
  /** Wrong tries so far. */
  wrong: WrongTry[];
  /** Several books share the name just given: the diver should add the author. Not a try. */
  whichBook?: { text: string } | null;
  /** The answer being checked, and when it was sent. */
  checking: { text: string; sentAt: number } | null;
  /** The right answer, once given (with its Urdu name, if it has one). */
  answer: { text: string; textUr?: string | null; grade: GradeId; points: number; checked: boolean; sentAt: number } | null;
}

/** One diver's result on a question, as everyone sees it once the question is over. */
export interface Result {
  playerId: string;
  text: string | null;
  textUr?: string | null;
  grade: GradeId | null;
  points: number;
  bonus: number;
  /** 1 for the first right answer, 2 for the second, …; null if not right. */
  place: number | null;
  checked: boolean;
}

export interface Round {
  questionId: string;
  results: Result[];
}

export interface RoomState {
  code: string;
  phase: "lobby" | "question" | "reveal" | "finished";
  hostId: string | null;
  players: RoomPlayer[];
  settings: RoomSettings;
  /** Question ids still to come (dealt at the start). */
  deck: string[];
  /** The current question's number, from 1; 0 in the lobby. */
  round: number;
  questionId: string | null;
  /** When the question (or the reveal) ends. */
  endsAt: number | null;
  /** Each diver's answering on the current question, by player id. */
  entries: Record<string, Entry>;
  /** Questions already over, with everyone's results. */
  rounds: Round[];
  winnerIds: string[];
  /** Changes on every move, so clients and the server can tell states apart. */
  version: number;
}

export function newRoom(code: string, settings: RoomSettings = defaultSettings()): RoomState {
  return {
    code,
    phase: "lobby",
    hostId: null,
    players: [],
    settings,
    deck: [],
    round: 0,
    questionId: null,
    endsAt: null,
    entries: {},
    rounds: [],
    winnerIds: [],
    version: 0,
  };
}

const bump = (s: RoomState, patch: Partial<RoomState>): RoomState => ({ ...s, ...patch, version: s.version + 1 });

/** A nickname as shown in the room, at most NAME_MAX characters. */
export const cleanName = (name: unknown): string => cleanChosenName(name, NAME_MAX);

/** A player joins (or comes back). Only in the lobby can a new player join. */
export function join(s: RoomState, id: string, name: string): { state: RoomState; error?: "full" | "started" | "no_name" } {
  const existing = s.players.find((p) => p.id === id);
  // Two players may not share a name: the second gets a number.
  const taken = (n: string) => s.players.some((p) => p.id !== id && p.name.toLowerCase() === n.toLowerCase());
  let unique = name;
  for (let n = 2; unique && taken(unique); n++) unique = `${name.slice(0, NAME_MAX - 3)} ${n}`;
  // A host who has dropped out cannot move the game on: whoever is here takes the room over.
  const hostHere = s.players.some((p) => p.id === s.hostId && p.connected);
  const hostId = hostHere ? s.hostId : id;
  if (existing) {
    const players = s.players.map((p) => (p.id === id ? { ...p, connected: true, name: unique || p.name } : p));
    return { state: bump(s, { players, hostId }) };
  }
  if (!name) return { state: s, error: "no_name" };
  if (s.phase !== "lobby") return { state: s, error: "started" };
  if (s.players.length >= ROOM_MAX_PLAYERS) return { state: s, error: "full" };
  const player: RoomPlayer = { id, name: unique, points: 0, connected: true };
  return { state: bump(s, { players: [...s.players, player], hostId }) };
}

/** A player's connection dropped (they may come back during a game) or they left the lobby. */
export function disconnect(s: RoomState, id: string, now: number): RoomState {
  if (s.phase === "lobby") {
    const players = s.players.filter((p) => p.id !== id);
    return bump(s, { players, hostId: s.hostId === id ? (players[0]?.id ?? null) : s.hostId });
  }
  const players = s.players.map((p) => (p.id === id ? { ...p, connected: false } : p));
  const hostId = s.hostId === id ? (players.find((p) => p.connected)?.id ?? s.hostId) : s.hostId;
  // Whoever is left may all have answered already.
  return maybeReveal(bump(s, { players, hostId }), now);
}

/** The host changes the game's settings, in the lobby. */
export function configure(s: RoomState, byId: string, raw: unknown): { state: RoomState; error?: "not_host" | "started" } {
  if (s.phase !== "lobby") return { state: s, error: "started" };
  if (byId !== s.hostId) return { state: s, error: "not_host" };
  return { state: bump(s, { settings: cleanSettings(raw, s.settings) }) };
}

const freshEntries = (players: RoomPlayer[]): Record<string, Entry> =>
  Object.fromEntries(players.map((p) => [p.id, { playerId: p.id, status: "thinking", wrong: [], checking: null, answer: null } satisfies Entry]));

/** The host starts the game with a dealt deck of question ids (at least settings.questions of them). */
export function start(s: RoomState, byId: string, deck: string[], now: number): { state: RoomState; error?: "not_host" | "too_few" | "started" | "no_questions" } {
  if (s.phase !== "lobby") return { state: s, error: "started" };
  if (byId !== s.hostId) return { state: s, error: "not_host" };
  if (s.players.length < ROOM_MIN_PLAYERS) return { state: s, error: "too_few" };
  const dealt = deck.slice(0, s.settings.questions);
  if (dealt.length === 0) return { state: s, error: "no_questions" };
  const players = s.players.map((p) => ({ ...p, points: 0 }));
  const [first, ...rest] = dealt;
  return {
    state: bump(s, {
      phase: "question",
      players,
      deck: rest,
      round: 1,
      questionId: first,
      endsAt: now + s.settings.seconds * 1000,
      entries: freshEntries(players),
      rounds: [],
      winnerIds: [],
    }),
  };
}

/** How many questions the game has in all. */
export const totalRounds = (s: Pick<RoomState, "round" | "deck" | "phase">): number => (s.phase === "lobby" ? 0 : s.round + s.deck.length);

/** Everyone still connected has a right answer, or is out of tries, and no check is waiting. */
function everyoneDone(s: RoomState): boolean {
  const here = s.players.filter((p) => p.connected);
  if (here.length === 0) return false;
  return here.every((p) => {
    const e = s.entries[p.id];
    return !e || (e.status !== "thinking" && !e.checking);
  });
}

/** Results for the current question, with the speed bonus by when right answers were sent. */
export function resultsOf(s: RoomState): Result[] {
  const right = Object.values(s.entries)
    .filter((e) => e.answer)
    .sort((a, b) => a.answer!.sentAt - b.answer!.sentAt);
  return s.players.map((p) => {
    const e = s.entries[p.id];
    const place = e?.answer ? right.indexOf(e) + 1 : null;
    const bonus = place ? (SPEED_BONUS[place - 1] ?? 0) : 0;
    return {
      playerId: p.id,
      text: e?.answer?.text ?? null,
      ...(e?.answer?.textUr ? { textUr: e.answer.textUr } : {}),
      grade: e?.answer?.grade ?? null,
      points: e?.answer?.points ?? 0,
      bonus,
      place,
      checked: e?.answer?.checked ?? false,
    };
  });
}

/** The question is over: everyone's results are scored and shown. */
function reveal(s: RoomState, now: number): RoomState {
  const results = resultsOf(s);
  const players = s.players.map((p) => {
    const r = results.find((x) => x.playerId === p.id);
    return r ? { ...p, points: p.points + r.points + r.bonus } : p;
  });
  return bump(s, {
    phase: "reveal",
    players,
    rounds: [...s.rounds, { questionId: s.questionId!, results }],
    endsAt: now + ROOM_REVEAL_MS,
  });
}

function maybeReveal(s: RoomState, now: number): RoomState {
  return s.phase === "question" && everyoneDone(s) ? reveal(s, now) : s;
}

/** After the reveal: the next question, or the end of the game. */
function advance(s: RoomState, now: number): RoomState {
  if (s.deck.length === 0) {
    const top = Math.max(...s.players.map((p) => p.points));
    return bump(s, {
      phase: "finished",
      endsAt: null,
      entries: {},
      winnerIds: s.players.filter((p) => p.points === top && top > 0).map((p) => p.id),
    });
  }
  const [next, ...rest] = s.deck;
  return bump(s, {
    phase: "question",
    deck: rest,
    round: s.round + 1,
    questionId: next,
    endsAt: now + s.settings.seconds * 1000,
    entries: freshEntries(s.players),
  });
}

/** The host moves on from the answers to the next question without waiting. */
export function next(s: RoomState, byId: string, now: number): RoomState {
  if (s.phase !== "reveal" || byId !== s.hostId) return s;
  return advance(s, now);
}

/**
 * Time passing: a question whose time is up is revealed (waiting up to ROOM_CHECK_CAP_MS for
 * checks still out), and a reveal whose time is up moves on.
 */
export function tick(s: RoomState, now: number): RoomState {
  if (s.endsAt === null || now < s.endsAt) return s;
  if (s.phase === "reveal") return advance(s, now);
  if (s.phase !== "question") return s;
  const waiting = Object.values(s.entries).some((e) => e.checking);
  if (waiting && now < s.endsAt + ROOM_CHECK_CAP_MS) return s;
  // Checks still out now do not count.
  const entries = Object.fromEntries(
    Object.entries(s.entries).map(([id, e]) => [id, e.checking ? { ...e, checking: null, wrong: [...e.wrong, { text: e.checking.text, reason: "", tooSlow: true }] } : e])
  );
  return reveal({ ...s, entries }, now);
}

/** When the room next needs tick(): the end of the question (or the check grace), or of the reveal. */
export function nextWake(s: RoomState): number | null {
  if (s.endsAt === null) return null;
  if (s.phase === "reveal") return s.endsAt;
  if (s.phase !== "question") return null;
  const waiting = Object.values(s.entries).some((e) => e.checking);
  return waiting ? s.endsAt + ROOM_CHECK_CAP_MS : s.endsAt;
}

function rightAnswer(s: RoomState, playerId: string, answer: Pick<Answer, "text" | "textUr" | "level">, checked: boolean, sentAt: number, now: number): RoomState {
  const { grade, points } = rarityOf(answer);
  const e = s.entries[playerId];
  const entries = { ...s.entries, [playerId]: { ...e, status: "right" as const, checking: null, answer: { text: answer.text, ...(answer.textUr ? { textUr: answer.textUr } : {}), grade, points, checked, sentAt } } };
  return maybeReveal(bump(s, { entries }), now);
}

function wrongTry(s: RoomState, playerId: string, attempt: WrongTry, now: number): RoomState {
  const e = s.entries[playerId];
  const wrong = [...e.wrong, attempt];
  const entries = { ...s.entries, [playerId]: { ...e, checking: null, whichBook: null, wrong, status: wrong.length >= ROOM_TRIES ? ("out" as const) : e.status } };
  return maybeReveal(bump(s, { entries }), now);
}

export type SubmitOutcome =
  | { kind: "ignored" }
  | { kind: "done"; state: RoomState }
  /** Not on the list: the room asks the checker and calls checked() with its verdict. */
  | { kind: "check"; state: RoomState; text: string };

/** A player's answer to the current question. */
export function submit(s: RoomState, playerId: string, text: string, question: Question, now: number): SubmitOutcome {
  const e = s.entries[playerId];
  if (s.phase !== "question" || !e || e.status !== "thinking" || e.checking || s.endsAt === null || now >= s.endsAt) return { kind: "ignored" };
  const input = text.trim().slice(0, 80);
  if (!input) return { kind: "ignored" };
  const verdict = validateReply(question, e.whichBook?.text ?? null, input);
  if (verdict.status === "accepted") return { kind: "done", state: rightAnswer(s, playerId, verdict.answer, false, now, now) };
  if (verdict.status === "empty") return { kind: "ignored" };
  // Several books share the name: the diver is asked which, as in a dive, and it is not a try.
  if (verdict.status === "ambiguous") {
    const entries = { ...s.entries, [playerId]: { ...e, whichBook: { text: input } } };
    return { kind: "done", state: bump(s, { entries }) };
  }
  if (verdict.status === "rejected" && verdict.nearMiss) {
    const { note, noteAr, noteUr } = verdict.nearMiss;
    return { kind: "done", state: wrongTry(s, playerId, { text: input, reason: note, ...(noteAr ? { reasonAr: noteAr } : {}), ...(noteUr ? { reasonUr: noteUr } : {}), nearMiss: true }, now) };
  }
  const entries = { ...s.entries, [playerId]: { ...e, whichBook: null, checking: { text: input, sentAt: now } } };
  return { kind: "check", text: input, state: bump(s, { entries }) };
}

export type CheckVerdict =
  | { kind: "accepted"; answer: Pick<Answer, "id" | "text" | "textUr" | "level"> }
  | { kind: "rejected"; reason: string; reasonAr?: string | null; reasonUr?: string | null }
  /** A title several books share: the player is asked for the author. */
  | { kind: "ambiguous" }
  /** The checker could not decide, or took longer than ROOM_CHECK_CAP_MS. */
  | { kind: "unknown"; tooSlow: boolean };

/** The checker's verdict on the answer `playerId` sent as `text`. */
export function checked(s: RoomState, playerId: string, text: string, verdict: CheckVerdict, now: number): RoomState {
  const e = s.entries[playerId];
  if (s.phase !== "question" || !e?.checking || e.checking.text !== text) return s;
  if (verdict.kind === "accepted") return rightAnswer(s, playerId, verdict.answer, true, e.checking.sentAt, now);
  if (verdict.kind === "ambiguous") {
    return bump(s, { entries: { ...s.entries, [playerId]: { ...e, checking: null, whichBook: { text } } } });
  }
  if (verdict.kind === "rejected") {
    const { reason, reasonAr, reasonUr } = verdict;
    return wrongTry(s, playerId, { text, reason, ...(reasonAr ? { reasonAr } : {}), ...(reasonUr ? { reasonUr } : {}) }, now);
  }
  return wrongTry(s, playerId, { text, reason: "", ...(verdict.tooSlow ? { tooSlow: true } : { unsure: true }) }, now);
}

/** The host starts another game in the same room, with the same settings and players. */
export function rematch(s: RoomState, byId: string): RoomState {
  if (s.phase !== "finished" || byId !== s.hostId) return s;
  const players = s.players.filter((p) => p.connected).map((p) => ({ ...p, points: 0 }));
  return bump(newRoom(s.code, s.settings), { players, hostId: s.hostId });
}

/**
 * What a player sees: no questions still to come, and while a question is open only their own
 * answering; of the others, only who has finished.
 */
export interface RoomView {
  code: string;
  phase: RoomState["phase"];
  hostId: string | null;
  players: RoomPlayer[];
  settings: RoomSettings;
  round: number;
  totalRounds: number;
  questionId: string | null;
  endsAt: number | null;
  /** This player's answering on the open question. */
  mine: Entry | null;
  /** Players who have finished the open question (a right answer, or out of tries). */
  done: string[];
  rounds: Round[];
  winnerIds: string[];
  version: number;
  you: string;
}

export function viewFor(s: RoomState, playerId: string): RoomView {
  return {
    code: s.code,
    phase: s.phase,
    hostId: s.hostId,
    players: s.players,
    settings: s.settings,
    round: s.round,
    totalRounds: totalRounds(s),
    questionId: s.questionId,
    endsAt: s.endsAt,
    mine: s.phase === "question" ? (s.entries[playerId] ?? null) : null,
    done: s.phase === "question" ? Object.values(s.entries).filter((e) => e.status !== "thinking" && !e.checking).map((e) => e.playerId) : [],
    rounds: s.rounds,
    winnerIds: s.winnerIds,
    version: s.version,
    you: playerId,
  };
}
