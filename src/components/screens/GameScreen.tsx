"use client";

import { useEffect, useState } from "react";
import { DIVE_INTRO_MS } from "@/config/rules";
import { currentQuestion, introLeft, timeLeft, totalDepth, type GameState } from "@/lib/game";
import { calculateDepth } from "@/lib/scoring";
import { stagesEntered, type Stage } from "@/lib/sea";
import { TITLES } from "@/lib/titles";
import { TopBar } from "../chrome/TopBar";
import { AnswerBox, BreathMeter, Checking, DiveHud, DiverLog, QuestionCard, ReadCountdown, Reveal } from "../game/DiveParts";
import { useGame } from "../GameProvider";
import { useGo } from "../Nav";
import { DiveWorld } from "../scene/DiveWorld";
import { useKeyboardOpen } from "../useKeyboard";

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
  if (!stage) return null;
  return (
    <div className="stage-banner" role="status" key={stage.id}>
      <p className="stage-banner-kicker">You reach</p>
      <p className="stage-banner-name">
        {stage.name} <span lang="ar">{stage.nameAr}</span>
      </p>
      <p className="stage-banner-line">{stage.line}</p>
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

export function GameScreen() {
  const { state, settings, api, submitAnswer, acceptSuggestion, declineSuggestion, nextQuestion, skipQuestion } = useGame();
  const go = useGo();
  const keyboard = useKeyboardOpen();
  const entered = useStageEntered(state);
  // A dive opens aboard the dhow; halfway through the opening the diver goes over the side,
  // and the first question shows once they are in the water.
  const intro = introLeft(state);
  const aboard = intro > DIVE_INTRO_MS / 2;
  const jumping = intro > 0 && !aboard;

  if (state.phase === "idle") {
    return (
      <Notice title="No dive under way">
        <button type="button" className="px-btn" onClick={() => go("home")}>
          Back to the boat
        </button>
      </Notice>
    );
  }

  if (state.phase === "finished") {
    return (
      <Notice title="This dive is over">
        <button type="button" className="px-btn" onClick={() => go("results")}>
          See your diving report
        </button>
        <button type="button" className="px-btn px-btn-ghost" onClick={() => go("home")}>
          Back to the boat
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
          result.answerText ??
          (result.answerId ? (question.answers.find((a) => a.id === result.answerId)?.text ?? result.input ?? "") : (result.input ?? "…")),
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
          <span className="topbar-label">{state.mode === "daily" ? `Dive #${state.diveNumber}` : state.replayOf ? `Dive #${state.replayOf} replay` : "Practice dive"}</span>
        </TopBar>
      )}
      <main className="dive" data-compact={keyboard || undefined} data-phase={intro > 0 ? "intro" : state.phase}>
        <DiveHud state={state} compact={keyboard} />
        {intro > 0 ? (
          <p className="dive-intro" role="status">
            {aboard ? "Aboard the dhow" : "Over the side!"}
          </p>
        ) : (
          <QuestionCard
            key={`${state.startedAt}-${state.round}`}
            question={question}
            round={state.round}
            total={total}
            arabic={settings.arabic && !keyboard}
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
                <BreathMeter msLeft={timeLeft(state)} paused />
                <Checking input={state.checking.input} />
              </>
            ) : (
              <>
                {state.phase === "preview" ? <ReadCountdown msLeft={timeLeft(state)} /> : <BreathMeter msLeft={timeLeft(state)} />}
                {/* A new notice (an answer kept for review) gives a fresh, empty box for another try. */}
                <AnswerBox
                  key={state.notice?.input ?? ""}
                  disabled={state.phase !== "answering"}
                  onSubmit={submitAnswer}
                  onSkip={skipQuestion}
                  notice={state.notice}
                  onAcceptSuggestion={acceptSuggestion}
                  onDeclineSuggestion={declineSuggestion}
                online={api !== null}
                />
              </>
            )}
          </QuestionCard>
        )}
        {!keyboard && intro === 0 && (state.phase === "preview" || state.phase === "reveal") && (
          <DiverLog seed={state.startedAt} round={state.round} />
        )}
        {result?.grade && (
          <p className="sr-only" role="status">
            {TITLES[result.grade].label} answer, {result.points} points.
          </p>
        )}
      </main>
      <StageBanner stage={entered} />
    </>
  );
}
