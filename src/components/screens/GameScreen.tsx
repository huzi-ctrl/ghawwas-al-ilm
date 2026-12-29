"use client";

import { useEffect, useState } from "react";
import { DIVE_INTRO_MS } from "@/config/rules";
import { answerMs, breathHeld, currentQuestion, introLeft, previewMs, timeLeft, totalDepth, type GameState } from "@/lib/game";
import { getAnswer } from "@/lib/questions";
import { calculateDepth } from "@/lib/scoring";
import { stagesEntered, type Stage } from "@/lib/sea";
import { StageName, useT } from "@/i18n";
import { TopBar } from "../chrome/TopBar";
import { AnswerBox, BreathMeter, Checking, DiveHud, DiverLog, QuestionCard, ReadCountdown, Reveal } from "../game/DiveParts";
import { useGame } from "../GameProvider";
import { useGo } from "../Nav";
import { DiveWorld } from "../scene/DiveWorld";
import { useKeyboardOpen, useSettleOnCard, useSettleWhileKeyboardOpen } from "../useKeyboard";

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <DiveWorld view="boat" depth={0} showGrades={false} />
      <TopBar />
      <main className="dive">
        <section className="panel card notice">
          <h1 className="notice-title">{title}</h1>
          <div className="notice-actions">{children}</div>
        </section>
      </main>
    </>
  );
}

/** A short banner when the diver passes into a new stage of the sea. */
function StageBanner({ stage }: { stage: Stage | null }) {
  const t = useT();
  if (!stage) return null;
  return (
    <div className="stage-banner" role="status" key={stage.id}>
      <p className="stage-banner-kicker">{t.youReach}</p>
      <p className="stage-banner-name">
        <StageName stage={stage} />
      </p>
      <p className="stage-banner-line">{t.stageLines[stage.id]}</p>
    </div>
  );
}

/**
 * The stage the latest answer carried the diver into, announced once the descent has finished.
 * It fades out by itself (CSS) and goes when the diver moves on.
 */
function useStageEntered(state: GameState): Stage | null {
  const [entered, setEntered] = useState<{ key: string; stage: Stage } | null>(null);
  const key = `${state.startedAt}|${state.round}`;
  const revealing = state.phase === "reveal";
  const after = totalDepth(state);
  const gained = calculateDepth(state.results[state.round]?.points ?? 0);
  useEffect(() => {
    if (!revealing) return;
    const stages = stagesEntered(after - gained, after);
    if (!stages.length) return;
    const stage = stages[stages.length - 1];
    const show = window.setTimeout(() => setEntered({ key, stage }), 1700);
    return () => window.clearTimeout(show);
  }, [key, revealing, after, gained]);
  return entered && entered.key === key && revealing ? entered.stage : null;
}

/**
 * While the breath runs, the back button asks first instead of leaving the dive behind with its
 * breath still running: one extra history entry (same address) catches it, and the breath pauses
 * while the question is hidden behind "Leave the dive?". Returns whether that is showing, and a
 * way to close it. It belongs to one question: it never carries over to the next.
 */
function useBackGuard(active: boolean, round: number, onAsk: () => void): [boolean, () => void] {
  const [askedIn, setAskedIn] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    if (!(window.history.state as { diveGuard?: boolean } | null)?.diveGuard) {
      window.history.pushState({ diveGuard: true }, "", window.location.href);
    }
    const back = () => {
      // The back button took the guard entry away: put it back and ask.
      window.history.pushState({ diveGuard: true }, "", window.location.href);
      onAsk();
      setAskedIn(round);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [active, round, onAsk]);
  return [askedIn === round && active, () => setAskedIn(null)];
}

export function GameScreen() {
  const { state, settings, api, submitAnswer, acceptSuggestion, declineSuggestion, nextQuestion, skipQuestion, typeAnswer, pauseBreath, resumeBreath, leaveDive, dailyInProgress } =
    useGame();
  const go = useGo();
  // (While an answer is being checked the breath is stopped, so leaving costs nothing then.)
  const timed = state.phase === "preview" || state.phase === "answering";
  const [asking, close] = useBackGuard(timed, state.round, pauseBreath);
  const stay = () => {
    close();
    resumeBreath();
  };
  const t = useT();
  // The screen unfolds in the same moment as the answer shows, not when the keyboard has finished
  // sliding away: that moved the answer down a moment after it appeared (29 December 2026).
  const keyboardOpen = useKeyboardOpen();
  const keyboard = keyboardOpen && state.phase !== "reveal";
  useSettleWhileKeyboardOpen(keyboard);
  const entered = useStageEntered(state);
  // A dive opens aboard the dhow; halfway through the opening the diver goes over the side,
  // and the first question shows once they are in the water.
  const intro = introLeft(state);
  const aboard = intro > DIVE_INTRO_MS / 2;
  const jumping = intro > 0 && !aboard;
  useSettleOnCard(`${state.startedAt}|${state.round}`, state.phase === "reveal" ? "answer" : state.phase === "preview" && intro === 0 ? "question" : null);

  if (state.phase === "idle") {
    return (
      <Notice title={t.noDiveUnderWay}>
        <button type="button" className="px-btn" onClick={() => go("home")}>
          {t.backToBoat}
        </button>
      </Notice>
    );
  }

  if (state.phase === "finished") {
    return (
      <Notice title={t.diveIsOver}>
        <button type="button" className="px-btn" onClick={() => go("results")}>
          {t.seeYourReport}
        </button>
        <button type="button" className="px-btn px-btn-ghost" onClick={() => go("home")}>
          {t.backToBoat}
        </button>
      </Notice>
    );
  }

  const question = currentQuestion(state);
  if (!question) return null;
  const total = state.questions.length;
  const result = state.phase === "reveal" ? state.results[state.round] : undefined;
  const isLast = state.round === total - 1;
  const depth = totalDepth(state);
  const answeringNow = state.phase === "answering" || state.phase === "checking";
  const sinking = result
    ? {
        label:
          (t.lang === "ur" && (result.answerTextUr ?? getAnswer(question, result.answerId)?.textUr)) ||
          (result.answerText ?? (result.answerId ? (getAnswer(question, result.answerId)?.text ?? result.input ?? "") : (result.input ?? "…"))),
        metres: calculateDepth(result.points),
        grade: result.grade,
      }
    : null;

  return (
    <>
      <DiveWorld
        view={aboard ? "boat" : "dive"}
        depth={depth}
        showGrades={answeringNow && !keyboard}
        sinking={sinking}
        moving={state.phase === "reveal" && !!result?.points}
        splash={jumping}
      />
      {!keyboard && (
        <TopBar>
          <span className="topbar-label">
            {state.mode === "daily"
              ? state.easy
                ? t.easyDiveNumber(state.diveNumber)
                : t.diveNumber(state.diveNumber)
              : state.replayOf
                ? t.replayNumber(state.replayOf)
                : t.practiceDive}
            {state.mode !== "daily" && state.easy ? ` · ${t.easyTag}` : ""}
          </span>
        </TopBar>
      )}
      {asking && (
        <div className="leave-ask" role="dialog" aria-modal="true" aria-labelledby="leave-ask-title">
          <section className="panel card">
            <h2 className="label" id="leave-ask-title">
              {t.leaveAskTitle}
            </h2>
            <p className="card-text">
              {dailyInProgress ? t.leaveAskDaily : t.leaveAskPractice}
            </p>
            <div className="underway-actions">
              <button type="button" className="px-btn px-btn-wide" autoFocus onClick={stay}>
                {t.stayAndDive}
              </button>
              <button
                type="button"
                className="px-btn px-btn-ghost"
                onClick={() => {
                  close();
                  resumeBreath();
                  if (dailyInProgress) skipQuestion();
                  else leaveDive();
                  go("home");
                }}
              >
                {dailyInProgress ? t.skipAndLeave : t.leaveTheDive}
              </button>
            </div>
          </section>
        </div>
      )}
      <main className="dive" data-compact={keyboard || undefined} data-phase={intro > 0 ? "intro" : state.phase}>
        <DiveHud state={state} compact={keyboard} />
        {intro > 0 ? (
          <p className="dive-intro" role="status">
            {aboard ? t.aboard : t.overTheSide}
          </p>
        ) : (
          <QuestionCard
            key={`${state.startedAt}-${state.round}`}
            question={question}
            round={state.round}
            total={total}
            arabic={settings.arabic}
          >
            {result ? (
              <Reveal
                question={question}
                result={result}
                isLast={isLast}
              online={api !== null}
                onNext={() => {
                  nextQuestion();
                  if (isLast) go("results");
                }}
              />
            ) : state.phase === "checking" && state.checking ? (
              <>
                <BreathMeter msLeft={timeLeft(state)} paused totalMs={answerMs(state)} />
                <Checking input={state.checking.input} />
              </>
            ) : (
              <>
                {state.phase === "preview" ? (
                  <ReadCountdown msLeft={timeLeft(state)} readMs={previewMs(state)} />
                ) : (
                  <BreathMeter msLeft={timeLeft(state)} paused={breathHeld(state)} totalMs={answerMs(state)} />
                )}
                {/* A new notice (an answer kept for review) gives a fresh, empty box for another try. */}
                <AnswerBox
                  key={state.notice?.input ?? ""}
                  disabled={state.phase !== "answering"}
                  onSubmit={submitAnswer}
                  onSkip={skipQuestion}
                  onType={typeAnswer}
                  initial={state.draft ?? ""}
                  notice={state.notice}
                  onAcceptSuggestion={acceptSuggestion}
                  onDeclineSuggestion={declineSuggestion}
                online={api !== null}
                />
              </>
            )}
          </QuestionCard>
        )}
        {/* Hidden while the player answers, but its room is kept: without it the page got shorter, and
            a page scrolled down jumped just as the answer box opened. */}
        {!keyboard && intro === 0 && <DiverLog seed={state.startedAt} round={state.round} hidden={answeringNow} />}
        {result?.grade && (
          <p className="sr-only" role="status">
            {t.srResult(t.titles[result.grade], result.points)}
          </p>
        )}
      </main>
      <StageBanner stage={entered} />
    </>
  );
}
