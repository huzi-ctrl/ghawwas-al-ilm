"use client";

// Live multiplayer, Halaqa (src/lib/room.ts): make or join a private room, choose the settings in
// its lobby, then answer the same questions as everyone else at the same time. After each question
// everyone's answers are shown; after the last, the totals. The room itself runs on the server
// (worker/room.ts); this screen shows it and sends the player's moves.

import { useEffect, useState, type FormEvent } from "react";
import { useT } from "@/i18n";
import { countDay } from "@/lib/dayCount";
import { getQuestion } from "@/lib/questions";
import { ROOM_MIN_PLAYERS, ROOM_QUESTION_COUNTS, ROOM_SECONDS, ROOM_TRIES, type RoomSettings, type RoomView } from "@/lib/room";
import { markQuestionAsked } from "@/lib/storage";
import { cleanRoomCode, makeRoom, saveRoomName, savedRoomName, TYPING_SHOWS_MS, useRoom } from "@/lib/roomClient";
import { TopBar } from "../chrome/TopBar";
import { BreathMeter } from "../game/DiveParts";
import { useTodayDiveNumber } from "../clock";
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
  const make = async () => {
    if (!cleanName) return setError("no_name");
    setBusy(true);
    // The player's own mode is the room's first setting; the host can change it in the lobby.
    const made = await makeRoom(settings.easy);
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
      <button type="button" className="px-btn px-btn-wide" disabled={busy} onClick={make}>
        {t.room.make}
      </button>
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
  const { view, error, status, offsetMs, typing, send, sendTyping } = useRoom(code, name);
  const now = useNow(offsetMs);
  // A Halaqa counts as playing today, as a dive does.
  const today = useTodayDiveNumber();
  const playing = view?.phase === "question";
  useEffect(() => {
    if (playing && today) void countDay("play", today);
  }, [playing, today]);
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
  // Who else is typing now (typing signals are timed by this device's clock).
  const typingNow = Object.entries(typing)
    .filter(([, at]) => now - offsetMs - at < TYPING_SHOWS_MS)
    .map(([id]) => id);
  return (
    <>
      <section className="panel card room-head" aria-labelledby="room-code">
        <h1 className="notice-title" id="room-code">
          {t.room.roomCode(code)}
        </h1>
        {view && view.phase !== "lobby" && <p className="card-note">{t.room.settingsSummary(view.settings.questions, view.settings.seconds, view.settings.easy)}</p>}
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
      {view?.phase === "lobby" && (
        <Lobby view={view} onSettings={(settings) => send({ type: "settings", settings })} onStart={() => send({ type: "start" })} />
      )}
      {view?.phase === "question" && <Asking key={view.round} view={view} now={now} onType={sendTyping} onAnswer={(text) => send({ type: "answer", text })} />}
      {view?.phase === "reveal" && <Reveal view={view} now={now} onNext={() => send({ type: "next" })} />}
      {view?.phase === "finished" && <Finished view={view} open={status !== "gone"} onRematch={() => send({ type: "rematch" })} />}
      {view && view.phase !== "finished" && <Players view={view} typing={typingNow} />}
    </>
  );
}

function Players({ view, typing }: { view: RoomView; typing: string[] }) {
  const t = useT();
  const asking = view.phase === "question";
  return (
    <section className="panel card" aria-label={t.room.finalScores}>
      <ul className="room-players">
        {view.players.map((p) => {
          const state = !asking ? null : view.done.includes(p.id) ? "done" : typing.includes(p.id) ? "typing" : "thinking";
          return (
            <li key={p.id} data-state={state ?? undefined}>
              <span className="room-player-name" dir="auto">
                {p.name}
              </span>
              {p.id === view.you && <span className="room-tag"> {t.room.you}</span>}
              {p.id === view.hostId && <span className="room-tag"> · {t.room.host}</span>}
              {!p.connected && <span className="room-tag"> · {t.room.away}</span>}
              <span className="room-player-stats">
                {state && (
                  <span className="room-player-state">
                    {state === "done" ? `✓ ${t.room.statusDone}` : state === "typing" ? `✎ ${t.room.statusTyping}` : t.room.statusThinking}
                    {" · "}
                  </span>
                )}
                {t.room.points(p.points)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One row of choices: the host can pick; everyone else sees what was picked. */
function Choices<V extends number | boolean>({
  label,
  options,
  value,
  canPick,
  onPick,
}: {
  label: string;
  options: { value: V; label: string }[];
  value: V;
  canPick: boolean;
  onPick: (value: V) => void;
}) {
  return (
    <fieldset className="room-choices">
      <legend className="toggle-label">{label}</legend>
      <div className="room-choice-row">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            className="px-btn room-choice"
            aria-pressed={o.value === value}
            disabled={!canPick && o.value !== value}
            onClick={() => canPick && o.value !== value && onPick(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Lobby({ view, onSettings, onStart }: { view: RoomView; onSettings: (s: Partial<RoomSettings>) => void; onStart: () => void }) {
  const t = useT();
  const host = view.hostId === view.you;
  const s = view.settings;
  return (
    <section className="panel card room-lobby" aria-labelledby="room-settings">
      <h2 className="label" id="room-settings">
        {t.room.settingsTitle}
      </h2>
      <Choices
        label={t.room.questionsSetting}
        options={ROOM_QUESTION_COUNTS.map((n) => ({ value: n as number, label: String(n) }))}
        value={s.questions}
        canPick={host}
        onPick={(questions) => onSettings({ questions })}
      />
      <Choices
        label={t.room.secondsSetting}
        options={ROOM_SECONDS.map((n) => ({ value: n as number, label: t.room.seconds(n) }))}
        value={s.seconds}
        canPick={host}
        onPick={(seconds) => onSettings({ seconds })}
      />
      <Choices
        label={t.room.kindSetting}
        options={[
          { value: false, label: t.room.allQuestions },
          { value: true, label: t.room.easyQuestions },
        ]}
        value={s.easy}
        canPick={host}
        onPick={(easy) => onSettings({ easy })}
      />
      {!host && <p className="card-note">{t.room.onlyHostSettings}</p>}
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

function QuestionText({ id }: { id: string | null }) {
  const { settings } = useGame();
  const t = useT();
  const question = id ? getQuestion(id) : undefined;
  if (!question) return null;
  return (
    <>
      {t.lang === "ur" && question.promptUr ? (
        <p className="qcard-prompt" lang="ur" dir="rtl">
          {question.promptUr}
        </p>
      ) : (
        <p className="qcard-prompt" dir="auto">
          {question.prompt}
        </p>
      )}
      {settings.arabic && question.promptAr && (
        <p className="qcard-prompt-ar" lang="ar" dir="rtl">
          {question.promptAr}
        </p>
      )}
    </>
  );
}

function Asking({ view, now, onType, onAnswer }: { view: RoomView; now: number; onType: () => void; onAnswer: (text: string) => void }) {
  const t = useT();
  const [text, setText] = useState("");
  const mine = view.mine;
  const msLeft = view.endsAt !== null ? Math.max(0, view.endsAt - now) : 0;
  const canAnswer = !!mine && mine.status === "thinking" && !mine.checking && msLeft > 0;
  // Remembered like any other question, so practice does not ask it again soon.
  const { questionId } = view;
  useEffect(() => {
    if (questionId) markQuestionAsked(questionId);
  }, [questionId]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canAnswer || !text.trim()) return;
    onAnswer(text);
    setText("");
  };
  const lastWrong = mine?.wrong.at(-1);
  return (
    <section className="panel card qcard" aria-live="polite">
      <p className="label">{t.room.questionOf(view.round, view.totalRounds)}</p>
      <QuestionText id={view.questionId} />
      <BreathMeter msLeft={msLeft} totalMs={view.settings.seconds * 1000} />
      {mine?.status === "right" && mine.answer ? (
        <p className="answer-notice answer-right" role="status" dir="auto">
          {t.room.youAnswered((t.lang === "ur" && mine.answer.textUr) || mine.answer.text, t.room.gradePoints(t.titles[mine.answer.grade], mine.answer.points))}
        </p>
      ) : mine?.status === "out" ? (
        <p className="answer-notice answer-wrong" role="status">
          {t.room.outOfTries}
        </p>
      ) : msLeft <= 0 && !mine?.checking ? (
        <p className="answer-notice" role="status">
          {t.room.timeUp}
        </p>
      ) : (
        <form className="answer" onSubmit={submit}>
          <input
            className="answer-input"
            value={text}
            maxLength={80}
            disabled={!canAnswer}
            placeholder={t.room.answerPlaceholder}
            onChange={(e) => {
              setText(e.target.value);
              onType();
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
      )}
      {mine?.checking && <p className="card-note">{t.room.checking}</p>}
      {mine?.status === "thinking" && mine.whichBook ? (
        <div className="answer-notice" role="alert" dir="auto">
          {t.ambiguousNotice(<bdi>{mine.whichBook.text}</bdi>, ((t.lang === "ur" && mine.whichBook.booksUr) || mine.whichBook.books).join(t.lang === "ur" ? "؛ " : "; "))}
        </div>
      ) : (
        mine?.status === "thinking" &&
        lastWrong && (
          <p className={lastWrong.unsure || lastWrong.tooSlow ? "answer-notice" : "answer-notice answer-wrong"} role="alert" dir="auto">
            {lastWrong.tooSlow ? t.room.tooSlow(lastWrong.text) : lastWrong.unsure ? t.room.unsure(lastWrong.text) : t.room.wrongTry(lastWrong.text)}{" "}
            {lastWrong.nearMiss ? t.nearMissNote(lastWrong.reason, lastWrong.reasonAr, lastWrong.reasonUr) : lastWrong.reason ? t.reason(lastWrong.reason, lastWrong.reasonAr, "rejected", lastWrong.reasonUr) : null} {t.room.triesLeft(ROOM_TRIES - mine.wrong.length)}
          </p>
        )
      )}
    </section>
  );
}

function Reveal({ view, now, onNext }: { view: RoomView; now: number; onNext: () => void }) {
  const t = useT();
  const round = view.rounds.at(-1);
  if (!round) return null;
  const last = view.round >= view.totalRounds;
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? "?";
  const sorted = [...round.results].sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || b.points - a.points);
  const secs = view.endsAt !== null ? Math.max(0, Math.ceil((view.endsAt - now) / 1000)) : 0;
  return (
    <section className="panel card qcard" aria-labelledby="room-reveal">
      <h2 className="label" id="room-reveal">
        {t.room.revealTitle(view.round)}
      </h2>
      <QuestionText id={round.questionId} />
      <ul className="room-results">
        {sorted.map((r) => (
          <li key={r.playerId} data-right={r.text ? true : undefined} data-you={r.playerId === view.you || undefined}>
            <span className="room-player-name" dir="auto">
              {name(r.playerId)}
            </span>
            <bdi className="room-result-answer" dir="auto">
              {(t.lang === "ur" && r.textUr) || (r.text ?? t.room.noAnswer)}
            </bdi>
            {r.grade && (
              <span className="room-result-points">
                {t.room.gradePoints(t.titles[r.grade], r.points)}
                {r.bonus > 0 && <span className="room-result-bonus"> · {t.room.speedBonus(r.bonus)}</span>}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="card-note">{t.room.nextIn(secs, last)}</p>
      {view.hostId === view.you && (
        <button type="button" className="px-btn px-btn-wide" onClick={onNext}>
          {t.room.nextNow(last)}
        </button>
      )}
    </section>
  );
}

function Finished({ view, open, onRematch }: { view: RoomView; open: boolean; onRematch: () => void }) {
  const t = useT();
  const winners = view.players.filter((p) => view.winnerIds.includes(p.id));
  const ranked = [...view.players].sort((a, b) => b.points - a.points);
  const title =
    winners.length > 1
      ? t.room.tie(winners.map((p) => p.name).join(", "))
      : winners[0]?.id === view.you
        ? t.room.youWin
        : winners[0]
          ? t.room.winner(winners[0].name)
          : t.room.finalScores;
  return (
    <section className="panel card" aria-labelledby="room-winner">
      <h2 className="notice-title" id="room-winner">
        {title}
      </h2>
      <ol className="room-final">
        {ranked.map((p) => (
          <li key={p.id} dir="auto" data-win={view.winnerIds.includes(p.id) || undefined}>
            {p.name}
            {p.id === view.you && ` ${t.room.you}`} · {t.room.points(p.points)}
          </li>
        ))}
      </ol>
      {!open ? null : view.hostId === view.you ? (
        <button type="button" className="px-btn px-btn-wide" onClick={onRematch}>
          {t.room.rematch}
        </button>
      ) : (
        <p className="card-note">{t.room.hostStarts}</p>
      )}
    </section>
  );
}
