"use client";

import { reasonKind } from "@/i18n/reasons";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { tipFor } from "@/data/tips";
import { ANSWER_MS, PREVIEW_MS, totalPoints, type GameState, type Notice, type RoundResult } from "@/lib/game";
import { gradePoints, type GradeId } from "@/lib/grades";
import { commonestAnswer, deeperAnswers, getAnswer, nearMissNoteAr, type Answer, type Question } from "@/lib/questions";
import { questionRarity } from "@/lib/rarity";
import { calculateDepth } from "@/lib/scoring";
import { stageProgress } from "@/lib/sea";
import { nearMissNoteUr } from "@/lib/urdu";
import { answerNote, categoryName, StageName, stageText, tipText, useT } from "@/i18n";
import { MAX_ANSWER_LENGTH, sameWords } from "@/lib/validation";
import { PixelNumber, Sprite } from "../pixel/PixelArt";
import { GRADE_SPRITE } from "../pixel/sprites";

/** A title as written in the interface. */
export function TitleText({ id }: { id: GradeId }) {
  return <>{useT().titles[id]}</>;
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
  const t = useT();
  return (
    <div className="hud" data-compact={compact || undefined}>
      <p className="hud-box hud-depth">
        <span className="hud-cap">{t.depth}</span>
        <span className="hud-num" data-testid="depth">
          {t.metres(depth)}
        </span>
      </p>
      <div className="hud-mid">
        <ol className="hud-pips" aria-label={t.questionOf(state.round + 1, state.questions.length)}>
          {state.questions.map((q, i) => {
            const r = state.results[i];
            const status = r ? (r.grade ? "scored" : r.outcome === "pending" ? "pending" : "missed") : i === state.round ? "current" : "ahead";
            const label = r
              ? r.grade
                ? t.pipScored(t.titles[r.grade], r.points)
                : r.outcome === "pending"
                  ? t.pipPending
                  : t.noPointsLower
              : i === state.round
                ? t.pipNow
                : t.pipToCome;
            return (
              <li key={q.id} className="hud-pip" data-status={status} data-grade={r?.grade ?? undefined} title={t.pipLabel(i + 1, label)}>
                <span className="sr-only">{t.pipLabel(i + 1, label)}</span>
              </li>
            );
          })}
        </ol>
        <p className="hud-q">{t.questionOf(state.round + 1, state.questions.length)}</p>
      </div>
      <p className="hud-box hud-score">
        <span className="hud-cap">{t.points}</span>
        <span className="hud-num" data-testid="points" aria-hidden>
          {points}
        </span>
        <span className="sr-only">{t.pointsAria(totalPoints(state))}</span>
      </p>
      {!compact && (
        <div className="hud-stage" data-stage={stage.id}>
          <span className="hud-stage-name">
            <StageName stage={stage} />
          </span>
          <span
            className="hud-stage-bar"
            role="progressbar"
            aria-label={t.progressNextStage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(fraction * 100)}
          >
            <span style={{ width: `${fraction * 100}%` }} />
          </span>
          <span className="hud-stage-next">{next ? t.toNextStage(t.metres(next.from - depth), stageText(t, next)) : t.deepestStage}</span>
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
  const t = useT();
  return (
    <article className="qcard" aria-labelledby="question-prompt">
      <p className="qcard-meta">
        <span className="qcard-category">{categoryName(t, question.category)}</span>
        <span className="qcard-count">
          {round + 1}/{total}
        </span>
      </p>
      {t.lang === "ur" && question.promptUr ? (
        <h1 id="question-prompt" className="qcard-prompt" lang="ur" dir="rtl">
          {question.promptUr}
        </h1>
      ) : (
        <h1 id="question-prompt" className="qcard-prompt" lang="en" dir="ltr">
          {question.prompt}
        </h1>
      )}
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
export function ReadCountdown({ msLeft, readMs = PREVIEW_MS }: { msLeft: number; readMs?: number }) {
  const secs = Math.max(1, Math.ceil(msLeft / 1000));
  const t = useT();
  return (
    <div className="readout" role="status">
      <PixelNumber value={secs} className="readout-digit" label={t.opensInAria(secs)} />
      <p className="readout-text">{t.readQuestion(Math.round(readMs / 1000))}</p>
    </div>
  );
}

const BREATH_SEGMENTS = 25;

/** Breath left to answer: 25 segments, one per second. Paused while an answer is being checked. */
export function BreathMeter({ msLeft, paused = false, totalMs = ANSWER_MS }: { msLeft: number; paused?: boolean; totalMs?: number }) {
  const secs = Math.ceil(msLeft / 1000);
  const lit = Math.ceil((msLeft / totalMs) * BREATH_SEGMENTS);
  const t = useT();
  // Spoken once, at 10 and at 5 seconds; never left saying a number the timer has passed.
  const announce = paused ? "" : secs === 10 || secs === 5 ? t.secondsLeft(secs) : "";
  return (
    <div className="breath" data-low={(!paused && secs <= 5) || undefined} data-paused={paused || undefined}>
      <span className="breath-label" aria-hidden>
        {paused ? t.paused : t.breath}
      </span>
      <span className="breath-bar" aria-hidden>
        {Array.from({ length: BREATH_SEGMENTS }, (_, i) => (
          <span key={i} className="breath-seg" data-lit={i < lit || undefined} />
        ))}
      </span>
      <span className="breath-secs" role="timer" aria-label={t.breathLeftAria(secs)}>
        {t.secs(secs)}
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
  const t = useT();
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
          {t.yourAnswer}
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
          disabled={disabled}
          maxLength={MAX_ANSWER_LENGTH}
          placeholder={disabled ? t.getReady : notice ? t.tryDifferentPlaceholder : t.typeYourAnswer}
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
            {t.answerCount(value.length, MAX_ANSWER_LENGTH)}
          </p>
        )}
        <div className={notice ? "answer-actions has-notice" : "answer-actions"}>
          {/* Pressing the button must not take focus from the answer box: on a phone that closes the
              keyboard, the page jumps, and the tap lands beside the button (it took two taps). */}
          <button type="submit" className="px-btn answer-submit" disabled={disabled || !value.trim()} onPointerDown={(e) => e.preventDefault()}>
            {t.answer}
          </button>
          <button type="button" className="px-btn px-btn-ghost answer-skip" disabled={disabled} onClick={onSkip}>
            {notice && !notice.wrong ? t.keepThisAnswer : t.skip}
          </button>
        </div>
      </form>
      {notice?.suggestion ? (
        <div className="answer-notice answer-suggest" role="status">
          <p>{t.suggestNotice(<Typed text={notice.input} />, <strong dir="auto">{(t.lang === "ur" && notice.suggestion.textUr) || notice.suggestion.text}</strong>)}</p>
          <div className="suggest-actions">
            <button type="button" className="px-btn" disabled={disabled} onClick={onAcceptSuggestion}>
              {t.suggestYes}
            </button>
            <button type="button" className="px-btn px-btn-ghost" disabled={disabled} onClick={onDeclineSuggestion}>
              {t.suggestNo}
            </button>
          </div>
        </div>
      ) : notice?.ambiguous ? (
        <div className="answer-notice" role="status">
          <p>{t.ambiguousNotice(<Typed text={notice.input} />, ((t.lang === "ur" && notice.ambiguousUr) || notice.ambiguous).join(t.lang === "ur" ? "؛ " : "; "))}</p>
        </div>
      ) : notice?.wrong ? (
        <div className="answer-notice answer-wrong" role="status">
          <p>{t.wrongNotice(<Typed text={notice.input} />, notice.nearMiss && notice.reason ? t.nearMissNote(notice.reason, notice.reasonAr, notice.reasonUr) : t.reason(notice.reason, notice.reasonAr, "rejected", notice.reasonUr))}</p>
        </div>
      ) : notice && (
        <div className="answer-notice" role="status">
          <p>{t.notOnListNotice(<Typed text={notice.input} />, t.reason(notice.reason, notice.reasonAr, "pending", notice.reasonUr), online)}</p>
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
  const t = useT();
  return (
    <div className="checking" role="status" aria-live="polite">
      <Sprite name="oyster" scale={3} className="checking-shell" />
      <p>{t.checking(<Typed text={input} />)}</p>
    </div>
  );
}

function arabicVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ar")) ?? null;
}

/** An Arabic voice on this device, if it has one (voices load after the page, so it is watched). */
function useArabicVoice(): SpeechSynthesisVoice | null {
  // Looked up before the first paint: the speaker button can take a line of its own, and coming a
  // moment later it pushed "Dive on" down.
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(arabicVoice);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const pick = () => setVoice(arabicVoice());
    pick();
    window.speechSynthesis.addEventListener("voiceschanged", pick);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", pick);
  }, []);
  return voice;
}

/** Says an answer's Arabic name with the device's own Arabic voice (nothing is sent anywhere). */
function SayArabic({ text }: { text: string }) {
  const voice = useArabicVoice();
  const t = useT();
  if (!voice) return null;
  return (
    <button
      type="button"
      className="say-ar"
      aria-label={t.hearArabicAria(text)}
      title={t.hearArabicTitle}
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

function AnswerName({ answer, speak = false }: { answer: Pick<Answer, "text" | "textAr" | "textUr">; speak?: boolean }) {
  const t = useT();
  const say = speak && answer.textAr ? <SayArabic text={answer.textAr} /> : null;
  // In Urdu: the Urdu name, with the Arabic beside it where that is a different word.
  if (t.lang === "ur" && answer.textUr) {
    return (
      <>
        <span lang="ur" dir="rtl">
          {answer.textUr}
        </span>
        {answer.textAr && !sameWords(answer.textUr, answer.textAr) && (
          <>
            {" "}
            <span className="ar-inline" lang="ar" dir="rtl">
              {answer.textAr}
            </span>
          </>
        )}
        {say}
      </>
    );
  }
  // Both forms, in the reading order of the interface.
  if (t.lang === "ar" && answer.textAr) {
    return (
      <>
        <span lang="ar" dir="rtl">
          {answer.textAr}
        </span>
        {say}
        {/* A real space, not only a margin: copied text and screen readers keep the two names apart. */}{" "}
        <span className="ar-inline" dir="auto">
          {answer.text}
        </span>
      </>
    );
  }
  return (
    <>
      <span dir="auto">{answer.text}</span>
      {answer.textAr && " "}
      {answer.textAr && (
        <span className="ar-inline" lang="ar" dir="rtl">
          {answer.textAr}
        </span>
      )}
      {say}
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

function outcomeHeading(result: RoundResult, t: ReturnType<typeof useT>): React.ReactNode {
  if (result.outcome === "accepted" && result.grade) return <TitleText id={result.grade} />;
  switch (result.outcome) {
    case "pending":
      return t.awaitingReview;
    case "skipped":
      return t.skipped;
    case "timeout":
      return t.outOfBreath;
    default:
      return t.notAccepted;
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
  const t = useT();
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
  const answer = getAnswer(question, result.answerId) ?? (result.answerText ? { text: result.answerText, textAr: null, textUr: result.answerTextUr } : undefined);
  const full = getAnswer(question, result.answerId);
  const typedAsShown = answer?.text === result.input || (t.lang === "ur" && !!answer?.textUr && !!result.input && sameWords(answer.textUr, result.input));
  const metres = calculateDepth(result.points);
  const examples = exampleAnswers(question, result);
  const check = result.check;
  const fromChecker =
    check &&
    (check.verdict === "ai_accepted" || check.verdict === "verified" || check.verdict === "ai_rejected" || check.verdict === "reviewer_rejected");
  const wide = useMedia("(min-width: 1100px)");
  // An archive answer's note is the checker's reason, so it is shown in the player's language.
  const note = full?.note && full.note !== check?.reason ? (full.archive ? t.reason(full.note, full.archive.reasonAr, "accepted", full.archive.reasonUr) : answerNote(t, full)) : null;
  const checkReason = check ? t.reason(check.reason, check.reasonAr, reasonKind(check.verdict), check.reasonUr) : null;
  const source = full?.source && !full.archive ? full.source : null;
  const flagged = full?.review === "flagged";
  const hasMore = !!(note || source || flagged || examples.length);

  return (
    <div className="reveal" data-grade={result.grade ?? undefined} data-outcome={result.outcome} ref={verdict} tabIndex={-1}>
      <div className="reveal-text" role="status">
        <p className="reveal-heading">
          <span className="reveal-grade">
            {result.grade && <Sprite name={GRADE_SPRITE[result.grade]} scale={2} className="reveal-emblem" />}
            {outcomeHeading(result, t)}
          </span>
          <span className="reveal-points" dir="ltr">+{result.points}</span>
        </p>
        {answer && (
          <p className="reveal-answer">
            <AnswerName answer={answer} speak />
          </p>
        )}
        {result.grade && (
          <p className="reveal-small">{t.gradeLine(t.gradeDescriptions[result.grade], gradePoints(result.grade), t.metres(metres))}</p>
        )}
        {result.input && (result.outcome !== "accepted" || (answer && !typedAsShown)) && (
          <p className="reveal-small">{t.youTyped(<Typed text={result.input} />, result.method)}</p>
        )}
        {result.outcome === "pending" && (
          <p className="reveal-small reveal-pending">
            {online ? t.pendingOnline : t.pendingOffline}
          </p>
        )}
        {result.nearMiss && <p className="reveal-small reveal-nearmiss">{t.nearMissNote(result.nearMiss.note, nearMissNoteAr(question.id, result.nearMiss), nearMissNoteUr(question.id, result.nearMiss))}</p>}
        {fromChecker && (
          <div className="reveal-check" data-verdict={check!.verdict}>
            <p className="reveal-small">
              {check!.verdict === "verified"
                ? t.verdictVerified
                : check!.verdict === "reviewer_rejected"
                  ? t.verdictReviewerRejected
                  : check!.verdict === "ai_accepted"
                    ? t.verdictAiAccepted
                    : t.verdictAiRejected}
              {checkReason ? ` ${checkReason}` : ""}
            </p>
            <SourceLinks sources={check!.sources} />
          </div>
        )}
        {hasMore && (
          <details className="reveal-more" open={wide}>
            <summary>{result.outcome === "accepted" ? t.moreAboutAnswer : t.answersThatWouldHaveCounted}</summary>
            {note && <p className="reveal-small" dir="auto">{note}</p>}
            {source && <p className="reveal-source">{t.source(source)}</p>}
            {flagged && <p className="reveal-small reveal-flag">{t.flaggedAnswer}</p>}
            {examples.length > 0 && (
              <div className="reveal-examples">
                <p className="reveal-small">
                  {result.grade ? t.rarerDeeper : t.wouldHaveCountedColon}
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
          {isLast ? t.surfaceWithPearl : t.diveOn}
        </button>
      </div>
    </div>
  );
}

/** A line from the diver's log: pearling history, the sea, or a tip. */
export function DiverLog({ seed, round, hidden = false }: { seed: number; round: number; hidden?: boolean }) {
  const tip = tipFor(seed, round);
  const t = useT();
  return (
    <aside className="divelog-tip" aria-label={t.fromDiversLog} style={hidden ? { visibility: "hidden" } : undefined}>
      <p>
        <span className="divelog-tip-mark" aria-hidden>
          ۞
        </span>{" "}
        {tipText(t, tip)}
      </p>
      {tip.source && <p className="divelog-tip-source">{tip.source}</p>}
    </aside>
  );
}
