"use client";

// Live multiplayer, String of Pearls (src/lib/room.ts): make or join a private room, wait in its
// lobby, then take turns naming answers under one shared breath. The room itself runs on the
// server (worker/room.ts); this screen shows it and sends the player's moves.

import { useEffect, useState, type FormEvent } from "react";
import { useT } from "@/i18n";
import { getQuestion } from "@/lib/questions";
import { ROOM_MIN_PLAYERS, type FeedItem, type RoomView } from "@/lib/room";
import { cleanRoomCode, makeRoom, saveRoomName, savedRoomName, useRoom } from "@/lib/roomClient";
import { TopBar } from "../chrome/TopBar";
import { BreathMeter } from "../game/DiveParts";
import { useGame } from "../GameProvider";
import { useGo } from "../Nav";
import { DiveWorld } from "../scene/DiveWorld";

/** The room code in the address (#room/ABCD), if any. */
function codeFromHash(): string | null {
  return cleanRoomCode(window.location.hash.replace(/^#room\/?/, ""));
}

export function RoomScreen() {
  const [code, setCode] = useState<string | null>(codeFromHash);
  const [name, setName] = useState<string>(() => (codeFromHash() ? savedRoomName() : ""));
  useEffect(() => {
    const follow = () => setCode(codeFromHash());
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const enter = (roomCode: string, as: string) => {
    saveRoomName(as);
    window.history.replaceState(null, "", `#room/${roomCode}`);
    setCode(roomCode);
    setName(as);
  };
  return (
    <>
      <DiveWorld view="boat" depth={0} showGrades={false} />
      <TopBar />
      <main className="dive room">{code && name ? <RoomLive code={code} name={name} /> : <RoomEntry code={code} onEnter={enter} />}</main>
    </>
  );
}

/** Make a room, or join one by its code (or the link's code). */
function RoomEntry({ code, onEnter }: { code: string | null; onEnter: (code: string, name: string) => void }) {
  const t = useT();
  const { settings } = useGame();
  const [name, setName] = useState(savedRoomName);
  const [typed, setTyped] = useState(code ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cleanName = name.replace(/\s+/g, " ").trim().slice(0, 20);
  const make = async (easy: boolean) => {
    if (!cleanName) return setError("no_name");
    setBusy(true);
    const made = await makeRoom(easy);
    setBusy(false);
    if ("code" in made) onEnter(made.code, cleanName);
    else setError(made.error);
  };
  const join = (event: FormEvent) => {
    event.preventDefault();
    if (!cleanName) return setError("no_name");
    const roomCode = cleanRoomCode(typed);
    if (!roomCode) return setError("no_room");
    onEnter(roomCode, cleanName);
  };
  return (
    <section className="panel card room-entry" aria-labelledby="room-title">
      <h1 className="notice-title" id="room-title">
        {t.room.title}
      </h1>
      <p className="card-text">{t.room.intro}</p>
      <label className="room-field">
        <span className="toggle-label">{t.room.yourName}</span>
        <input className="answer-input" value={name} maxLength={20} placeholder={t.room.namePlaceholder} onChange={(e) => setName(e.target.value)} dir="auto" />
      </label>
      {/* Both kinds of room; the player's own mode first. */}
      <div className="underway-actions">
        {[settings.easy, !settings.easy].map((easy, i) => (
          <button key={String(easy)} type="button" className={i === 0 ? "px-btn px-btn-wide" : "px-btn px-btn-ghost"} disabled={busy} onClick={() => make(easy)}>
            {easy ? t.room.makeEasy : t.room.make}
          </button>
        ))}
      </div>
      <p className="fine">{t.room.easyNote}</p>
      <form className="room-join" onSubmit={join}>
        <label className="room-field">
          <span className="toggle-label">{t.room.codeLabel}</span>
          <input
            className="answer-input room-code-input"
            value={typed}
            maxLength={60}
            placeholder={t.room.codePlaceholder}
            autoCapitalize="characters"
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>
        <button type="submit" className="px-btn">
          {t.room.join}
        </button>
      </form>
      {error && (
        <p className="answer-notice answer-wrong" role="alert">
          {t.room.errors[error] ?? t.room.errors.other}
        </p>
      )}
    </section>
  );
}

function useNow(offsetMs: number): number {
  const [now, setNow] = useState(() => Date.now() + offsetMs);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() + offsetMs), 200);
    return () => window.clearInterval(timer);
  }, [offsetMs]);
  return now;
}

function RoomLive({ code, name }: { code: string; name: string }) {
  const t = useT();
  const go = useGo();
  const { view, easy, error, status, offsetMs, typing, send, sendTyping } = useRoom(code, name);
  const now = useNow(offsetMs);
  const [copied, setCopied] = useState(false);
  const leave = () => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    go("home");
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/#room/${code}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // The code is on screen to read out instead.
    }
  };
  return (
    <>
      <section className="panel card room-head" aria-labelledby="room-code">
        <h1 className="notice-title" id="room-code">
          {t.room.roomCode(code)}
        </h1>
        {easy && <p className="card-note">{t.room.easyRoom}</p>}
        <div className="underway-actions">
          <button type="button" className="px-btn px-btn-ghost" onClick={copyLink}>
            {copied ? t.room.linkCopied : t.room.copyLink}
          </button>
          <button type="button" className="px-btn px-btn-ghost" onClick={leave}>
            {t.room.leave}
          </button>
        </div>
        {status === "reconnecting" && <p className="card-note">{t.room.reconnecting}</p>}
        {error && (
          <p className="answer-notice answer-wrong" role="alert">
            {t.room.errors[error] ?? t.room.errors.other}
          </p>
        )}
      </section>
      {view && <Players view={view} />}
      {view?.phase === "lobby" && <Lobby view={view} onStart={() => send({ type: "start" })} />}
      {view?.phase === "playing" && (
        <Playing
          view={view}
          now={now}
          typing={typing && typing.playerId === view.turnId ? typing.text : ""}
          onType={sendTyping}
          onAnswer={(text) => send({ type: "answer", text })}
        />
      )}
      {view?.phase === "finished" && <Finished view={view} onRematch={() => send({ type: "rematch" })} />}
      {view && view.feed.length > 0 && <Feed view={view} />}
    </>
  );
}

function Players({ view }: { view: RoomView }) {
  const t = useT();
  return (
    <section className="panel card" aria-label={t.room.finalScores}>
      <ul className="room-players">
        {view.players.map((p) => (
          <li key={p.id} data-turn={view.turnId === p.id || undefined} data-out={p.out || undefined}>
            <span className="room-player-name" dir="auto">
              {p.name}
            </span>
            {p.id === view.you && <span className="room-tag"> {t.room.you}</span>}
            {p.id === view.hostId && <span className="room-tag"> · {t.room.host}</span>}
            {!p.connected && <span className="room-tag"> · {t.room.away}</span>}
            <span className="room-player-stats">
              {p.out ? t.room.out : t.room.breaths(p.lives)} · {t.room.points(p.points)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Lobby({ view, onStart }: { view: RoomView; onStart: () => void }) {
  const t = useT();
  const host = view.hostId === view.you;
  return (
    <section className="panel card">
      <p className="card-text">{t.room.lobbyText(view.players.length, ROOM_MIN_PLAYERS)}</p>
      {host ? (
        <button type="button" className="px-btn px-btn-wide" disabled={view.players.length < ROOM_MIN_PLAYERS} onClick={onStart}>
          {t.room.start}
        </button>
      ) : (
        <p className="card-note">{t.room.hostStarts}</p>
      )}
    </section>
  );
}

function Playing({
  view,
  now,
  typing,
  onType,
  onAnswer,
}: {
  view: RoomView;
  now: number;
  /** What the diver whose turn it is has typed so far (another player's turn only). */
  typing: string;
  onType: (text: string) => void;
  onAnswer: (text: string) => void;
}) {
  const t = useT();
  const { settings } = useGame();
  const [text, setText] = useState("");
  const question = view.questionId ? getQuestion(view.questionId) : undefined;
  const mine = view.turnId === view.you;
  const turnName = view.players.find((p) => p.id === view.turnId)?.name ?? "";
  const msLeft = view.turnEndsAt !== null ? Math.max(0, view.turnEndsAt - now) : (view.pausedLeft ?? 0);
  const canAnswer = mine && !view.checking && msLeft > 0;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canAnswer || !text.trim()) return;
    onAnswer(text);
    setText("");
  };
  return (
    <section className="panel card qcard" aria-live="polite">
      {question && (
        <>
          <p className="qcard-prompt" dir="auto">
            {question.prompt}
          </p>
          {settings.arabic && question.promptAr && (
            <p className="qcard-prompt-ar" lang="ar" dir="rtl">
              {question.promptAr}
            </p>
          )}
        </>
      )}
      <p className="room-turn" data-mine={mine || undefined}>
        {view.checking ? t.room.checking : mine ? t.room.yourTurn : t.room.theirTurn(turnName)}
      </p>
      <BreathMeter msLeft={msLeft} totalMs={view.turnMs} paused={!!view.checking} />
      {/* Another diver's turn: their answer appears here as they type it. */}
      {!mine && !view.checking && (
        <p className="room-typing" aria-live="off">
          <span className="room-typing-label">{t.room.typing(turnName)}</span>{" "}
          <bdi className="room-typing-text" dir="auto">
            {typing}
          </bdi>
          <span className="room-typing-caret" aria-hidden />
        </p>
      )}
      <form className="answer" onSubmit={submit}>
        <input
          className="answer-input"
          value={text}
          maxLength={80}
          disabled={!mine}
          placeholder={mine ? t.room.answerPlaceholder : t.room.notYourTurn}
          onChange={(e) => {
            setText(e.target.value);
            if (mine) onType(e.target.value);
          }}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          dir="auto"
          aria-label={t.room.answerPlaceholder}
        />
        <div className="answer-actions">
          <button type="submit" className="px-btn answer-submit" disabled={!canAnswer || !text.trim()} onPointerDown={(e) => e.preventDefault()}>
            {t.room.send}
          </button>
        </div>
      </form>
      <p className="fine">{t.room.questionsLeft(view.questionsLeft)}</p>
    </section>
  );
}

function Finished({ view, onRematch }: { view: RoomView; onRematch: () => void }) {
  const t = useT();
  const winner = view.players.find((p) => p.id === view.winnerId);
  const ranked = [...view.players].sort((a, b) => Number(a.out) - Number(b.out) || b.points - a.points);
  return (
    <section className="panel card" aria-labelledby="room-winner">
      <h2 className="notice-title" id="room-winner">
        {view.winnerId === view.you ? t.room.youWin : winner ? t.room.winner(winner.name) : t.room.finalScores}
      </h2>
      <ol className="room-final">
        {ranked.map((p) => (
          <li key={p.id} dir="auto">
            {p.name} · {t.room.points(p.points)}
          </li>
        ))}
      </ol>
      {view.hostId === view.you ? (
        <button type="button" className="px-btn px-btn-wide" onClick={onRematch}>
          {t.room.rematch}
        </button>
      ) : (
        <p className="card-note">{t.room.hostStarts}</p>
      )}
    </section>
  );
}

function Feed({ view }: { view: RoomView }) {
  const t = useT();
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? "?";
  const line = (item: FeedItem): string => {
    switch (item.kind) {
      case "accepted":
        return t.room.accepted(name(item.playerId), item.text, t.room.gradePoints(t.titles[item.grade], item.points));
      case "rejected":
        return t.room.rejected(name(item.playerId), item.text, item.reason);
      case "repeat":
        return t.room.repeat(name(item.playerId), item.text);
      case "timeout":
        return t.room.timeout(name(item.playerId), item.livesLeft);
      case "breathBack":
        return t.room.breathBack(name(item.playerId));
      case "checkTooSlow":
        return t.room.tooSlow(name(item.playerId), item.text);
      case "newQuestion":
        return `— ${t.room.newQuestion} —`;
    }
  };
  return (
    <section className="panel card">
      <ul className="room-feed">
        {[...view.feed]
          .reverse()
          .slice(0, 10)
          .map((item, i) => (
            <li key={view.feed.length - i} data-kind={item.kind} dir="auto">
              {line(item)}
            </li>
          ))}
      </ul>
    </section>
  );
}
