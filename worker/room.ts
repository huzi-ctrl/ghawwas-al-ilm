// A live multiplayer room (Halaqa, src/lib/room.ts): one Durable Object per room code.
//
// It keeps the room's state, talks to each player over a WebSocket (hibernating between messages,
// so an idle room costs nothing), runs each question's time and the reveal after it with an alarm,
// and asks the answer checker about answers that are not on the list: past verdicts answer at
// once; a fresh check may finish up to ROOM_CHECK_CAP_MS after the question's time is up, within
// the rooms' daily share of checks.
//
// Messages from a player:   {type:"hello", key, name}   {type:"settings", settings}   {type:"start"}
//                           {type:"answer", text}       {type:"next"}   {type:"rematch"}
//                           {type:"typing"}             (the player is typing: no text is sent)
// Messages to a player:     {type:"state", room}        {type:"error", error}   {type:"typing", playerId}
// Typing is passed straight on to the others and never stored; what is typed never leaves the
// player's device until they send it, and other players' answers are shown only once the question
// is over (viewFor).
// `key` is a random secret kept on the player's device; their id in the room is a hash of it, so
// seeing someone's id does not let you take their seat.

import { DurableObject } from "cloudflare:workers";
import schedule from "../src/data/daily-schedule.json";
import { diveNumberAt } from "../src/lib/dailyDeal";
import type { Question } from "../src/lib/questions";
import {
  checked,
  cleanName,
  configure,
  defaultSettings,
  disconnect,
  join,
  newRoom,
  next,
  nextWake,
  rematch,
  ROOM_CHECK_CAP_MS,
  ROOM_QUESTION_COUNTS,
  roomQuestions,
  start,
  submit,
  tick,
  viewFor,
  type CheckVerdict,
  type RoomState,
} from "../src/lib/room";
import { callerHash, roomCheck, type CheckReply, type Env } from "./api";
import { chooseVerifier, countryOf } from "./checker";

interface RoomEnv extends Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/** A room nobody has been in for this long is forgotten. */
const IDLE_MS = 60 * 60_000;
/** Questions dealt for one game: as many as the longest game asks. */
const DECK_SIZE = Math.max(...ROOM_QUESTION_COUNTS);

interface Attachment {
  /** The player's country, to pick a checker offered there (checker.ts); gone when they leave. */
  country?: string;
  playerId?: string;
  /** The connection's callerHash (daily-changing, salted), for the hourly limit on new answers. */
  caller?: string;
}

async function playerIdFor(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`room-seat:${key}`));
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The questions a game is played with (roomQuestions), in a random order. */
function dealDeck(easy: boolean): string[] {
  return shuffled(roomQuestions(schedule, diveNumberAt(Date.now()), easy)).slice(0, DECK_SIZE);
}

export class DiveRoom extends DurableObject<RoomEnv> {
  private room: RoomState | null = null;
  private loaded = false;
  private readonly questions = new Map<string, Question | null>();

  private async load(): Promise<RoomState | null> {
    if (!this.loaded) {
      this.room = (await this.ctx.storage.get<RoomState>("room")) ?? null;
      // A room saved by the earlier game (String of Pearls) has no settings: start it afresh.
      if (this.room && !this.room.settings) this.room = null;
      this.loaded = true;
    }
    return this.room;
  }

  private async question(id: string | null): Promise<Question | null> {
    if (!id) return null;
    if (!this.questions.has(id)) {
      const response = await this.env.ASSETS.fetch(new Request(`https://assets.local/q/${id}.json`));
      this.questions.set(id, response.ok ? ((await response.json()) as Question) : null);
    }
    return this.questions.get(id) ?? null;
  }

  /** Saves a new state, sets the next alarm and tells every player. */
  private async save(next: RoomState): Promise<void> {
    this.room = next;
    await this.ctx.storage.put("room", next);
    await this.ctx.storage.setAlarm(nextWake(next) ?? Date.now() + IDLE_MS);
    for (const socket of this.ctx.getWebSockets()) {
      const { playerId } = (socket.deserializeAttachment() as Attachment | null) ?? {};
      // `now` lets each player count the breath down by the server's clock, not their own.
      if (playerId) socket.send(JSON.stringify({ type: "state", room: viewFor(next, playerId), now: Date.now() }));
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/open") && request.method === "POST") {
      // A new room under a fresh code; refused if the code is taken.
      if (await this.load()) return new Response("taken", { status: 409 });
      const body = (await request.json().catch(() => null)) as { code?: string; easy?: boolean } | null;
      this.room = newRoom(String(body?.code ?? ""), defaultSettings(body?.easy === true));
      await this.ctx.storage.put("room", this.room);
      await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
      return new Response("ok");
    }
    if (!(await this.load())) return new Response("There is no room with that code.", { status: 404 });
    if (url.pathname.endsWith("/exists")) return new Response("ok");
    const caller = await callerHash(request, this.env, new Date());
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ caller, country: countryOf(request) } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(socket: RoomSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = await this.load();
    if (!room || typeof raw !== "string" || raw.length > 2_000) return;
    let message: { type?: string; key?: unknown; name?: unknown; text?: unknown; settings?: unknown };
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    const fail = (error: string) => socket.send(JSON.stringify({ type: "error", error }));
    const attachment = (socket.deserializeAttachment() as Attachment | null) ?? {};

    if (message.type === "hello") {
      if (typeof message.key !== "string" || message.key.length < 16 || message.key.length > 128) return fail("bad_request");
      const playerId = await playerIdFor(message.key);
      socket.serializeAttachment({ ...attachment, playerId } satisfies Attachment);
      const joined = join(this.room!, playerId, cleanName(message.name));
      if (joined.error) return fail(joined.error);
      return this.save(joined.state);
    }
    const playerId = attachment.playerId;
    if (!playerId) return fail("say_hello");
    const now = Date.now();

    if (message.type === "settings") {
      const set = configure(this.room!, playerId, message.settings);
      if (set.error) return fail(set.error);
      return this.save(set.state);
    }
    if (message.type === "start") {
      const started = start(this.room!, playerId, dealDeck(this.room!.settings.easy), now);
      if (started.error) return fail(started.error);
      return this.save(started.state);
    }
    if (message.type === "next") return this.save(next(this.room!, playerId, now));
    if (message.type === "rematch") return this.save(rematch(this.room!, playerId));
    if (message.type === "typing") {
      // Only that the player is typing, while a question is open; passed on, never stored.
      const room = this.room!;
      if (room.phase !== "question" || room.entries[playerId]?.status !== "thinking") return;
      const typing = JSON.stringify({ type: "typing", playerId });
      for (const other of this.ctx.getWebSockets()) {
        if (other !== socket && (other.deserializeAttachment() as Attachment | null)?.playerId !== playerId) other.send(typing);
      }
      return;
    }
    if (message.type === "answer" && typeof message.text === "string") {
      const question = await this.question(this.room!.questionId);
      if (!question) return fail("no_question");
      const outcome = submit(this.room!, playerId, message.text, question, now);
      if (outcome.kind === "ignored") return;
      await this.save(outcome.state);
      if (outcome.kind === "done") return;
      const verdict = await this.check(question, outcome.text, attachment.caller ?? "unknown", attachment.country);
      return this.save(checked(this.room!, playerId, outcome.text, verdict, Date.now()));
    }
  }

  /** The checker's verdict, or "too slow" past ROOM_CHECK_CAP_MS (the check still finishes and is kept). */
  private async check(question: Question, text: string, caller: string, country?: string): Promise<CheckVerdict> {
    const deps = {
      now: () => new Date(),
      loadQuestion: (id: string) => this.question(id),
      verifier: chooseVerifier(this.env, country),
    };
    const verdict = roomCheck(this.env, deps, question.id, text, caller)
      .then((reply) => verdictFrom(reply, question))
      .catch((): CheckVerdict => ({ kind: "unknown", tooSlow: false }));
    const slow = new Promise<CheckVerdict>((ok) => setTimeout(() => ok({ kind: "unknown", tooSlow: true }), ROOM_CHECK_CAP_MS));
    return Promise.race([verdict, slow]);
  }

  async webSocketClose(socket: RoomSocket): Promise<void> {
    const room = await this.load();
    const { playerId } = (socket.deserializeAttachment() as Attachment | null) ?? {};
    if (!room || !playerId) return;
    const stillHere = this.ctx.getWebSockets().some((s) => s !== socket && (s.deserializeAttachment() as Attachment | null)?.playerId === playerId);
    if (!stillHere) await this.save(disconnect(room, playerId, Date.now()));
  }

  async webSocketError(socket: RoomSocket): Promise<void> {
    await this.webSocketClose(socket);
  }

  /** A question's or a reveal's time is up, or the room has been idle long enough to forget. */
  async alarm(): Promise<void> {
    const room = await this.load();
    if (!room) return;
    const now = Date.now();
    const wake = nextWake(room);
    if (wake !== null) {
      const moved = tick(room, now);
      if (moved !== room) return this.save(moved);
      await this.ctx.storage.setAlarm(Math.max(wake, now + 50));
      return;
    }
    if (this.ctx.getWebSockets().length === 0) {
      await this.ctx.storage.deleteAll();
      this.room = null;
      this.loaded = true;
      return;
    }
    await this.ctx.storage.setAlarm(now + IDLE_MS);
  }
}

/** What the checker's reply means for the room. */
export function verdictFrom(reply: CheckReply, question: Question): CheckVerdict {
  if (reply.status === "listed") {
    const answer = question.answers.find((a) => a.id === reply.answerId);
    return answer ? { kind: "accepted", answer } : { kind: "unknown", tooSlow: false };
  }
  if (reply.status === "accepted") {
    const { id, text, textUr, level } = reply.answer;
    return { kind: "accepted", answer: { id, text, textUr, level: level as Question["answers"][number]["level"] } };
  }
  if (reply.status === "ambiguous") return { kind: "ambiguous" };
  if (reply.status === "rejected") return { kind: "rejected", reason: reply.reason, reasonAr: reply.reasonAr, reasonUr: reply.reasonUr };
  return { kind: "unknown", tooSlow: false };
}
