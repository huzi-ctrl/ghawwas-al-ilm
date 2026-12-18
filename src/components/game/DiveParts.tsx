"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { tipFor } from "@/data/tips";
import { ANSWER_MS, PREVIEW_MS, totalPoints, type GameState, type Notice, type RoundResult } from "@/lib/game";
import { gradePoints, type GradeId } from "@/lib/grades";
import { GRADE_STYLE } from "@/lib/labels";
import { commonestAnswer, deeperAnswers, getAnswer, getCategory, type Answer, type Question } from "@/lib/questions";
import { questionRarity } from "@/lib/rarity";
import { calculateDepth } from "@/lib/scoring";
import { formatMetres, stageProgress } from "@/lib/sea";
import { TITLES } from "@/lib/titles";
import { MAX_ANSWER_LENGTH } from "@/lib/validation";
import { PixelNumber, Sprite } from "../pixel/PixelArt";
import { GRADE_SPRITE } from "../pixel/sprites";

/** A title as written in the interface. */
export function TitleText({ id }: { id: GradeId }) {
  return <>{TITLES[id].label}</>;
}

/** True while a media query matches (false on the server and before hydration). */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", changed);
      return () => list.removeEventListener("change", changed);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** A number that counts up (or down) to its new value, in step with the diver's descent. */
function useCountUp(value: number, ms = 1600): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const k = reduce ? 1 : Math.min(1, (t - began) / ms);
      const v = Math.round(start + (value - start) * (1 - (1 - k) ** 3));
      from.current = v;
      setShown(v);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

/** Depth, the seven questions, points, and the current stage of the sea. */
export function DiveHud({ state, compact = false }: { state: GameState; compact?: boolean }) {
  const points = useCountUp(totalPoints(state));
  const depth = calculateDepth(points);
  const { stage, next, fraction } = stageProgress(depth);
  return (
    <div className="hud" data-compact={compact || undefined}>
      <p className="hud-box hud-depth">
        <span className="hud-cap">Depth</span>
        <span className="hud-num" data-testid="depth">
          {formatMetres(depth)}
        </span>
      </p>
      <div className="hud-mid">
        <ol className="hud-pips" aria-label={`Question ${state.round + 1} of ${state.questions.length}`}>
          {state.questions.map((q, i) => {
            const r = state.results[i];
            const status = r ? (r.grade ? "scored" : r.outcome === "pending" ? "pending" : "missed") : i === state.round ? "current" : "ahead";
            const label = r
              ? r.grade
                ? `${TITLES[r.grade].label}, ${r.points} points`
                : r.outcome === "pending"
                  ? "kept for review"
                  : "no points"
              : i === state.round
                ? "now"
                : "to come";
            return (
              <li key={q.id} className="hud-pip" data-status={status} data-grade={r?.grade ?? undefined} title={`Question ${i + 1}: ${label}`}>
                <span className="sr-only">{`Question ${i + 1}: ${label}`}</span>
              </li>
            );
          })}
        </ol>
        <p className="hud-q">
          Question {state.round + 1} of {state.questions.length}
        </p>
      </div>
      <p className="hud-box hud-score">
        <span className="hud-cap">Points</span>
        <span className="hud-num" data-testid="points" aria-hidden>
          {points}
        </span>
        <span className="sr-only">{totalPoints(state)} points</span>
      </p>
      {!compact && (
        <div className="hud-stage" data-stage={stage.id}>
          <span className="hud-stage-name">
            {stage.name} <span lang="ar">{stage.nameAr}</span>
          </span>
          <span
            className="hud-stage-bar"
            role="progressbar"
            aria-label="Progress to the next stage"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(fraction * 100)}
          >
            <span style={{ width: `${fraction * 100}%` }} />
          </span>
          <span className="hud-stage-next">{next ? `${formatMetres(next.from - depth)} to ${next.name}` : "The deepest stage of all"}</span>
        </div>
      )}
    </div>
  );
}

export function QuestionCard({
  question,
  round,
  total,
  arabic,
  children,
}: {
  question: Question;
  round: number;
  total: number;
  arabic: boolean;
  children: React.ReactNode;
}) {
  return (
    <article className="qcard" aria-labelledby="question-prompt">
      <p className="qcard-meta">
        <span className="qcard-category">{getCategory(question.category).name}</span>
        <span className="qcard-count">
          {round + 1}/{total}
        </span>
      </p>
      <h1 id="question-prompt" className="qcard-prompt">
        {question.prompt}
      </h1>
      {arabic && question.promptAr && (
        <p className="qcard-prompt-ar" lang="ar" dir="rtl">
          {question.promptAr}
        </p>
      )}
      {children}
    </article>
  );
}

/** The three seconds to read the question. */
export function ReadCountdown({ msLeft }: { msLeft: number }) {
  const secs = Math.max(1, Math.ceil(msLeft / 1000));
  return (
    <div className="readout" role="status">
      <PixelNumber value={secs} className="readout-digit" label={`Answer box opens in ${secs}`} />
      <p className="readout-text">Read the question. The answer box opens in {Math.round(PREVIEW_MS / 1000)} seconds.</p>
    </div>
  );
}

const BREATH_SEGMENTS = 25;

/** Breath left to answer: 25 segments, one per second. Paused while an answer is being checked. */
export function BreathMeter({ msLeft, paused = false }: { msLeft: number; paused?: boolean }) {
  const secs = Math.ceil(msLeft / 1000);
  const lit = Math.ceil((msLeft / ANSWER_MS) * BREATH_SEGMENTS);
  // Spoken once, at 10 and at 5 seconds; never left saying a number the timer has passed.
  const announce = paused ? "" : secs === 10 || secs === 5 ? `${secs} seconds left` : "";
  return (
    <div className="breath" data-low={(!paused && secs <= 5) || undefined} data-paused={paused || undefined}>
      <span className="breath-label" aria-hidden>
        {paused ? "Paused" : "Breath"}
      </span>
      <span className="breath-bar" aria-hidden>
        {Array.from({ length: BREATH_SEGMENTS }, (_, i) => (
          <span key={i} className="breath-seg" data-lit={i < lit || undefined} />
        ))}
      </span>
      <span className="breath-secs" role="timer" aria-label={`${secs} seconds of breath left`}>
        {secs}s
      </span>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

/** One answer per question: English, transliteration or Arabic script. */
export function AnswerBox({
  disabled,
  onSubmit,
  onSkip,
  onType,
  initial = "",
  notice,
  onAcceptSuggestion,
  onDeclineSuggestion,
  online = true,
}: {
  disabled: boolean;
  onSubmit: (answer: string) => void;
  /** Skips the question, or keeps the answer awaiting review if there is one. */
  onSkip: () => void;
  /** The player typed (the box's new text): kept in case the breath runs out before it is sent. */
  onType?: (value: string) => void;
  /** Text already typed (after a reload), so the box shows what would be checked. */
  initial?: string;
  notice: Notice | null;
  /** "Did you mean …?" answered yes / no. */
  onAcceptSuggestion?: () => void;
  onDeclineSuggestion?: () => void;
  /** Whether this copy of the game has its server, where answers are kept for review. */
  online?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!disabled) input.current?.focus({ preventScroll: true });
  }, [disabled]);
  return (
    <>
      <form
        className="answer"
        onSubmit={(e) => {
          e.preventDefault();
          if (!disabled && value.trim()) onSubmit(value);
        }}
      >
        <label htmlFor="answer-input" className="sr-only">
          Your answer
        </label>
        <input
          ref={input}
          id="answer-input"
          className="answer-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onType?.(e.target.value);
          }}
          onFocus={(e) => {
            // Once the on-screen keyboard has opened, keep the answer box and its buttons in view.
            const field = e.currentTarget;
            window.setTimeout(() => field.closest(".qcard")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 320);
          }}
          disabled={disabled}
          maxLength={MAX_ANSWER_LENGTH}
          placeholder={disabled ? "Get ready…" : notice ? "Try another answer" : "Type your answer"}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="send"
          dir="auto"
          aria-describedby={value.length >= MAX_ANSWER_LENGTH - 15 ? "answer-count" : undefined}
        />
        {value.length >= MAX_ANSWER_LENGTH - 15 && (
          <p id="answer-count" className="answer-count" data-full={value.length >= MAX_ANSWER_LENGTH || undefined}>
            {value.length} / {MAX_ANSWER_LENGTH} characters
          </p>
        )}
        <div className={notice ? "answer-actions has-notice" : "answer-actions"}>
          {/* Pressing the button must not take focus from the answer box: on a phone that closes the
              keyboard, the page jumps, and the tap lands beside the button (it took two taps). */}
          <button type="submit" className="px-btn answer-submit" disabled={disabled || !value.trim()} onPointerDown={(e) => e.preventDefault()}>
            Answer
          </button>
          <button type="button" className="px-btn px-btn-ghost answer-skip" disabled={disabled} onClick={onSkip}>
            {notice && !notice.wrong ? "Keep this answer" : "Skip"}
          </button>
        </div>
      </form>
      {notice?.suggestion ? (
        <div className="answer-notice answer-suggest" role="status">
          <p>
            <Typed text={notice.input} /> isn&rsquo;t on our list. Did you mean{" "}
            <strong dir="auto">{notice.suggestion.text}</strong>?
          </p>
          <div className="suggest-actions">
            <button type="button" className="px-btn" disabled={disabled} onClick={onAcceptSuggestion}>
              Yes, that one
            </button>
            <button type="button" className="px-btn px-btn-ghost" disabled={disabled} onClick={onDeclineSuggestion}>
              No, I meant what I typed
            </button>
          </div>
        </div>
      ) : notice?.wrong ? (
        <div className="answer-notice answer-wrong" role="status">
          <p>
            <Typed text={notice.input} /> isn&rsquo;t right.{notice.reason ? <> {notice.reason}</> : null} Try another answer while you still have
            breath.
          </p>
        </div>
      ) : notice && (
        <div className="answer-notice" role="status">
          <p>
            <Typed text={notice.input} /> isn&rsquo;t on our list yet.{" "}
            {notice.reason ??
              (online
                ? "It is saved for a reviewer to check, so it won't count as wrong."
                : "This copy of the game can't check it, so it won't count as wrong.")}{" "}
            Try another answer, or keep this one.
          </p>
        </div>
      )}
    </>
  );
}

/**
 * What the player typed, in quotation marks that stay put: the text is isolated with <bdi>, so
 * Arabic inside an English sentence reads right to left without flipping the quotes around it.
 */
export function Typed({ text }: { text: string }) {
  return (
    <span className="typed">
      &ldquo;<bdi>{text}</bdi>&rdquo;
    </span>
  );
}

/** How long the verdict is shown before "Dive on" takes a press. */
export const REVEAL_GUARD_MS = 1200;

/** An answer that is not on the list, being checked: the breath timer waits. */
export function Checking({ input }: { input: string }) {
  return (
    <div className="checking" role="status" aria-live="polite">
      <Sprite name="oyster" scale={3} className="checking-shell" />
      <p>
        Checking <Typed text={input} /> with the answer checker. Your breath is paused.
      </p>
    </div>
  );
}

/** An Arabic voice on this device, if it has one (voices load after the page, so it is watched). */
function useArabicVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const pick = () => setVoice(window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ar")) ?? null);
    pick();
    window.speechSynthesis.addEventListener("voiceschanged", pick);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", pick);
  }, []);
  return voice;
}

/** Says an answer's Arabic name with the device's own Arabic voice (nothing is sent anywhere). */
function SayArabic({ text }: { text: string }) {
  const voice = useArabicVoice();
  if (!voice) return null;
  return (
    <button
      type="button"
      className="say-ar"
      aria-label={`Hear "${text}" in Arabic`}
      title="Hear it in Arabic"
      onClick={() => {
        const speech = window.speechSynthesis;
        speech.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = 0.85;
        speech.speak(utterance);
      }}
    >
      <span aria-hidden>🔊</span>
    </button>
  );
}

function AnswerName({ answer, speak = false }: { answer: Pick<Answer, "text" | "textAr">; speak?: boolean }) {
  return (
    <>
      <span dir="auto">{answer.text}</span>
      {answer.textAr && (
        <span className="ar-inline" lang="ar" dir="rtl">
          {answer.textAr}
        </span>
      )}
      {speak && answer.textAr && <SayArabic text={answer.textAr} />}
    </>
  );
}

/** A few answers that would have counted, rarer ones first. */
function exampleAnswers(question: Question, result: RoundResult): Answer[] {
  if (result.grade) return deeperAnswers(question, result.grade, 2);
  const common = commonestAnswer(question);
  return [...(common ? [common] : []), ...deeperAnswers(question, null, 2)];
}

/** Links to the sources the answer checker relied on. */
export function SourceLinks({ sources }: { sources: { title: string; url: string }[] }) {
  if (!sources.length) return null;
  return (
    <ul className="sources">
      {sources.map((s) => (
        <li key={s.url}>
          <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
            {s.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

function outcomeHeading(result: RoundResult): React.ReactNode {
  if (result.outcome === "accepted" && result.grade) return <TitleText id={result.grade} />;
  switch (result.outcome) {
    case "pending":
      return "Awaiting review";
    case "skipped":
      return "Skipped";
    case "timeout":
      return "Out of breath";
    default:
      return "Not accepted";
  }
}

/** What the answer was worth, how far it took the diver, and where it came from. */
export function Reveal({
  question,
  result,
  isLast,
  onNext,
  online = true,
}: {
  question: Question;
  result: RoundResult;
  isLast: boolean;
  onNext: () => void;
  /** Whether this copy of the game has its server, where answers are kept for review. */
  online?: boolean;
}) {
  const next = useRef<HTMLButtonElement>(null);
  // "Dive on" takes a press only after a moment, and is never focused for the player: an Enter
  // meant for the answer box, however late, must not skip the verdict (retests, 17 and 18
  // December 2026). The verdict itself takes focus, so a screen reader reads it; Tab reaches
  // "Dive on".
  const [ready, setReady] = useState(false);
  const verdict = useRef<HTMLDivElement>(null);
  useEffect(() => {
    verdict.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => setReady(true), REVEAL_GUARD_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const answer = getAnswer(question, result.answerId) ?? (result.answerText ? { text: result.answerText, textAr: null } : undefined);
  const full = getAnswer(question, result.answerId);
  const metres = calculateDepth(result.points);
  const examples = exampleAnswers(question, result);
  const check = result.check;
  const fromChecker =
    check &&
    (check.verdict === "ai_accepted" || check.verdict === "verified" || check.verdict === "ai_rejected" || check.verdict === "reviewer_rejected");
  const wide = useMedia("(min-width: 1100px)");
  const note = full?.note && full.note !== check?.reason ? full.note : null;
  const source = full?.source && !full.archive ? full.source : null;
  const flagged = full?.review === "flagged";
  const hasMore = !!(note || source || flagged || examples.length);

  return (
    <div className="reveal" data-grade={result.grade ?? undefined} data-outcome={result.outcome} ref={verdict} tabIndex={-1}>
      <div className="reveal-text" role="status">
        <p className="reveal-heading">
          <span className="reveal-grade">
            {result.grade && <Sprite name={GRADE_SPRITE[result.grade]} scale={2} className="reveal-emblem" />}
            {outcomeHeading(result)}
          </span>
          <span className="reveal-points">+{result.points}</span>
        </p>
        {answer && (
          <p className="reveal-answer">
            <AnswerName answer={answer} speak />
          </p>
        )}
        {result.grade && (
          <p className="reveal-small">
            {GRADE_STYLE[result.grade].description}: {gradePoints(result.grade)} points, sinking {formatMetres(metres)}.
          </p>
        )}
        {result.input && (result.outcome !== "accepted" || (answer && answer.text !== result.input)) && (
          <p className="reveal-small">
            You typed <Typed text={result.input} />
            {result.method === "close"
              ? ", a close spelling."
              : result.method === "suggested"
                ? ", and said you meant this."
                : result.method === "keyword"
                ? ", which describes it."
                : result.method === "fuller"
                  ? ", a fuller form of the name."
                  : "."}
          </p>
        )}
        {result.outcome === "pending" && (
          <p className="reveal-small reveal-pending">
            {online
              ? "It isn’t on our list and could not be checked yet, so it is saved for a reviewer. It is not counted as wrong."
              : "It isn’t on our list, and this copy of the game can’t check it. It is not counted as wrong."}
          </p>
        )}
        {result.nearMiss && <p className="reveal-small reveal-nearmiss">{result.nearMiss.note}</p>}
        {fromChecker && (
          <div className="reveal-check" data-verdict={check!.verdict}>
            <p className="reveal-small">
              {check!.verdict === "verified"
                ? "Not on the curated list, but confirmed by a reviewer."
                : check!.verdict === "reviewer_rejected"
                  ? "A reviewer has ruled this answer out."
                  : check!.verdict === "ai_accepted"
                    ? "Checked automatically by the AI answer checker. A person will still review it."
                    : "Ruled out by the automatic checker (AI). A person will review it, so this may change."}
              {check!.reason ? ` ${check!.reason}` : ""}
            </p>
            <SourceLinks sources={check!.sources} />
          </div>
        )}
        {hasMore && (
          <details className="reveal-more" open={wide}>
            <summary>{result.outcome === "accepted" ? "More about this answer" : "Answers that would have counted"}</summary>
            {note && <p className="reveal-small">{note}</p>}
            {source && <p className="reveal-source">Source: {source}</p>}
            {flagged && <p className="reveal-small reveal-flag">This answer is marked for a reviewer to check before it is relied on.</p>}
            {examples.length > 0 && (
              <div className="reveal-examples">
                <p className="reveal-small">
                  {result.grade ? "Rarer answers that would have taken you deeper:" : "Answers that would have counted:"}
                </p>
                <ul>
                  {examples.map((a) => {
                    const g = questionRarity(question).get(a.id)?.grade;
                    return (
                      <li key={a.id} data-grade={g}>
                        <AnswerName answer={a} /> {g && <span className="reveal-example-grade">{<TitleText id={g} />}</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </details>
        )}
        <button
          ref={next}
          type="button"
          className="px-btn reveal-next"
          onClick={() => ready && onNext()}
          // A held-down Enter (key repeat) never moves on: the player has to press it afresh.
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && (e.repeat || !ready)) e.preventDefault();
          }}
          aria-disabled={!ready}
        >
          {isLast ? "Surface with your pearl" : "Dive on"}
        </button>
      </div>
    </div>
  );
}

/** A line from the diver's log: pearling history, the sea, or a tip. */
export function DiverLog({ seed, round }: { seed: number; round: number }) {
  const tip = tipFor(seed, round);
  return (
    <aside className="divelog-tip" aria-label="From the diver's log">
      <p>
        <span className="divelog-tip-mark" aria-hidden>
          ۞
        </span>{" "}
        {tip.text}
      </p>
      {tip.source && <p className="divelog-tip-source">{tip.source}</p>}
    </aside>
  );
}
