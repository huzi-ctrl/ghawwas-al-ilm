// A live multiplayer room (String of Pearls, src/lib/room.ts): one Durable Object per room code.
//
// It keeps the room's state, talks to each player over a WebSocket (hibernating between messages,
// so an idle room costs nothing), runs the turn's breath with an alarm, and asks the answer
// checker about answers that are not on the list: past verdicts answer at once; a fresh check holds
// the breath (once a turn) for at most ROOM_CHECK_CAP_MS, within the rooms' daily share of checks.
//
// Messages from a player:   {type:"hello", key, name}   {type:"start"}   {type:"answer", text}   {type:"rematch"}
//                           {type:"typing", text}       (what the player whose turn it is has typed so far)
// Messages to a player:     {type:"state", room}        {type:"error", error}   {type:"typing", playerId, text}
// Typing is passed straight on to the others and never stored.
// `key` is a random secret kept on the player's device; their id in the room is a hash of it, so
// seeing someone's id does not let you take their seat.

import { DurableObject } from "cloudflare:workers";
import schedule from "../src/data/daily-schedule.json";
import { diveNumberAt } from "../src/lib/dailyDeal";
import type { Question } from "../src/lib/questions";
import {
  checked,
  cleanName,
  disconnect,
  join,
  newRoom,
  rematch,
  ROOM_CHECK_CAP_MS,
  ROOM_EASY_TURN_MS,
  ROOM_TURN_MS,
  start,
  submit,
  timeout,
  viewFor,
  type CheckVerdict,
  type RoomState,
} from "../src/lib/room";
import { roomCheck, type CheckReply, type Env } from "./api";
import { chooseVerifier } from "./checker";

interface RoomEnv extends Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/** A room nobody has been in for this long is forgotten. */
const IDLE_MS = 60 * 60_000;
/** Questions dealt for one game (the game rarely gets through them all). */
const DECK_SIZE = 20;

interface Attachment {
  playerId?: string;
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

/** The questions a game is played with: from the daily schedule's days still to come. */
function dealDeck(easy: boolean): string[] {
  const s = schedule as { dives: string[][]; easy?: string[][] };
  const days = (easy && s.easy?.length ? s.easy : s.dives).slice(diveNumberAt(Date.now()) - 1);
  return shuffled([...new Set(days.flat())]).slice(0, DECK_SIZE);
}

export class DiveRoom extends DurableObject<RoomEnv> {
  private room: RoomState | null = null;
  private easy = false;
  private loaded = false;
  private readonly questions = new Map<string, Question | null>();

  private async load(): Promise<RoomState | null> {
    if (!this.loaded) {
      this.room = (await this.ctx.storage.get<RoomState>("room")) ?? null;
      this.easy = (await this.ctx.storage.get<boolean>("easy")) ?? false;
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
    if (next.phase === "playing" && next.turnEndsAt !== null) await this.ctx.storage.setAlarm(next.turnEndsAt);
    else await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
    for (const socket of this.ctx.getWebSockets()) {
      const { playerId } = (socket.deserializeAttachment() as Attachment | null) ?? {};
      // `now` lets each player count the breath down by the server's clock, not their own.
      if (playerId) socket.send(JSON.stringify({ type: "state", room: viewFor(next, playerId), easy: this.easy, now: Date.now() }));
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/open") && request.method === "POST") {
      // A new room under a fresh code; refused if the code is taken.
      if (await this.load()) return new Response("taken", { status: 409 });
      const body = (await request.json().catch(() => null)) as { code?: string; easy?: boolean } | null;
      this.easy = body?.easy === true;
      this.room = newRoom(String(body?.code ?? ""), this.easy ? ROOM_EASY_TURN_MS : ROOM_TURN_MS);
      await this.ctx.storage.put("room", this.room);
      await this.ctx.storage.put("easy", this.easy);
      await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
      return new Response("ok");
    }
    if (!(await this.load())) return new Response("There is no room with that code.", { status: 404 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({});
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(socket: RoomSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = await this.load();
    if (!room || typeof raw !== "string" || raw.length > 2_000) return;
    let message: { type?: string; key?: unknown; name?: unknown; text?: unknown };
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
      socket.serializeAttachment({ playerId } satisfies Attachment);
      const joined = join(this.room!, playerId, cleanName(message.name));
      if (joined.error) return fail(joined.error);
      return this.save(joined.state);
    }
    const playerId = attachment.playerId;
    if (!playerId) return fail("say_hello");
    const now = Date.now();

    if (message.type === "start") {
      const started = start(this.room!, playerId, dealDeck(this.easy), now);
      if (started.error) return fail(started.error);
      return this.save(started.state);
    }
    if (message.type === "rematch") return this.save(rematch(this.room!, playerId));
    if (message.type === "typing" && typeof message.text === "string") {
      // Only the diver whose turn it is, while the game is on; passed on, never stored.
      const room = this.room!;
      if (room.phase !== "playing" || room.turnId !== playerId) return;
      const typing = JSON.stringify({ type: "typing", playerId, text: message.text.slice(0, 80) });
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
      if (outcome.kind === "done") return this.save(outcome.state);
      if (outcome.paused) await this.save(outcome.state);
      const verdict = await this.check(question, message.text.trim().slice(0, 80));
      return this.save(checked(this.room!, playerId, message.text.trim().slice(0, 80), verdict, outcome.paused, Date.now()));
    }
  }

  /** The checker's verdict, or "too slow" past ROOM_CHECK_CAP_MS (the check still finishes and is kept). */
  private async check(question: Question, text: string): Promise<CheckVerdict> {
    const deps = {
      now: () => new Date(),
      loadQuestion: (id: string) => this.question(id),
      verifier: chooseVerifier(this.env),
    };
    const verdict = roomCheck(this.env, deps, question.id, text)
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

  /** A turn's breath ran out, or the room has been idle long enough to forget. */
  async alarm(): Promise<void> {
    const room = await this.load();
    if (!room) return;
    const now = Date.now();
    if (room.phase === "playing" && room.turnEndsAt !== null && now >= room.turnEndsAt) return this.save(timeout(room, now));
    if (room.phase === "playing" && room.turnEndsAt !== null) {
      await this.ctx.storage.setAlarm(room.turnEndsAt);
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
  if (reply.status === "accepted") return { kind: "accepted", answer: { id: reply.answer.id, text: reply.answer.text, level: reply.answer.level as Question["answers"][number]["level"] } };
  if (reply.status === "rejected") return { kind: "rejected", reason: reply.reason };
  return { kind: "unknown", tooSlow: false };
}
