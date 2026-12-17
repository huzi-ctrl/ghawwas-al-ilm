"use client";

import { useState } from "react";
import { ANSWER_MS, isDiving, PREVIEW_MS, timeLeft } from "@/lib/game";
import { CATEGORIES, type CategoryId } from "@/lib/questions";
import { GRADES, gradePoints } from "@/lib/grades";
import { GRADE_STYLE } from "@/lib/labels";
import { calculateDepth, QUESTIONS_PER_GAME } from "@/lib/scoring";
import { formatMetres, STAGE_PEARLS, STAGES } from "@/lib/sea";
import { dailyStreakInfo, STREAK_SAVER_DIVES } from "@/lib/stats";
import { TITLES } from "@/lib/titles";
import { Logo } from "../brand/Logo";
import { useSheets } from "../chrome/Sheets";
import { TopBar } from "../chrome/TopBar";
import { diveDate } from "@/lib/dailyDeal";
import { TitleText } from "../game/DiveParts";
import { useGame } from "../GameProvider";
import { useGo } from "../Nav";
import { FriendsCard } from "../friends/Friends";
import { Sprite } from "../pixel/PixelArt";
import { GRADE_SPRITE } from "../pixel/sprites";
import { QUESTION_COUNT } from "../questionCount";
import { RankPlaque } from "../rank/RankParts";
import { NextDive } from "../results/ResultParts";
import { SkyScene } from "../scene/Scenery";

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** The main button aboard: begin today's dive, carry on with it, or see its report. */
function BeginDescent() {
  const { state, today, todayDaily, dailyInProgress, startDaily, showDive } = useGame();
  const go = useGo();
  if (!today) return null;
  if (dailyInProgress) {
    return (
      <button type="button" className="px-btn px-btn-hero" onClick={() => go("game")}>
        Continue today&rsquo;s dive ▼
      </button>
    );
  }
  if (todayDaily) {
    return (
      <button
        type="button"
        className="px-btn px-btn-hero"
        onClick={() => {
          showDive(todayDaily.id);
          go("results");
        }}
      >
        Today&rsquo;s diving report
      </button>
    );
  }
  return (
    <button
      type="button"
      className="px-btn px-btn-hero"
      disabled={isDiving(state)}
      onClick={() => {
        if (startDaily()) go("game");
      }}
    >
      ▼ Begin descent ▼
    </button>
  );
}

function DailyCard() {
  const { state, today, todayDaily, dailyInProgress, history } = useGame();
  const { days: streak, saved } = today ? dailyStreakInfo(history, today) : { days: 0, saved: [] as number[] };
  return (
    <section className="panel card daily" aria-labelledby="daily-title">
      <p className="label daily-date">{today ? `Today, ${DATE_FORMAT.format(new Date(`${diveDate(today)}T12:00:00Z`))}` : "Today"}</p>
      {!today ? (
        <p className="card-text">Finding today&rsquo;s dive…</p>
      ) : (
        <>
          <h2 className="daily-number" id="daily-title">
            Dive #{today}
          </h2>
          {dailyInProgress ? (
            <p className="card-text">
              You are on question {state.round + 1} of {state.questions.length}. Your breath kept running while you were away.
            </p>
          ) : todayDaily ? (
            <>
              <p className="card-text">
                Done: you reached <strong className="depth-text">{formatMetres(calculateDepth(todayDaily.points))}</strong> with {todayDaily.points}{" "}
                points.
              </p>
              <p className="trail" aria-label="Your answers by grade">
                {todayDaily.grades.map((g, i) => (
                  <Sprite key={i} name={g ? GRADE_SPRITE[g] : "miss"} scale={2} title={g ? TITLES[g].label : "No points"} />
                ))}
              </p>
              <NextDive />
            </>
          ) : (
            <p className="card-text">
              {QUESTIONS_PER_GAME} questions, the same for everyone today. {Math.round(PREVIEW_MS / 1000)} seconds to read,{" "}
              {Math.round(ANSWER_MS / 1000)} seconds of breath to answer. One dive a day.
            </p>
          )}
          {isDiving(state) && !dailyInProgress && <p className="card-note">Finish your practice dive first.</p>}
          {streak > 0 && (
            <p className="streak">
              Streak: {streak} {streak === 1 ? "day" : "days"}
              {saved.length > 0 && (
                <span className="streak-saved">
                  {" "}
                  (streak saver used for Dive #{saved[0]}: one missed day in {STREAK_SAVER_DIVES} is forgiven)
                </span>
              )}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** Every daily dive before today, newest first: replay one as a practice dive. */
function ArchiveCard() {
  const { today, history, state, dailyInProgress, startReplay } = useGame();
  const go = useGo();
  const [showAll, setShowAll] = useState(false);
  const [failed, setFailed] = useState<number | null>(null);
  if (today < 2) return null;
  const dives = Array.from({ length: today - 1 }, (_, i) => today - 1 - i);
  const shown = showAll ? dives : dives.slice(0, 7);
  const busy = isDiving(state);
  return (
    <section className="panel card archive" aria-labelledby="archive-title">
      <h2 className="label" id="archive-title">
        Past dives
      </h2>
      <p className="card-text">Every daily dive so far. A replay is a practice dive: it doesn&rsquo;t change your streak.</p>
      <ul className="archive-list">
        {shown.map((n) => {
          const daily = history.find((d) => d.id === `daily-${n}`);
          const best = Math.max(-1, ...history.filter((d) => d.replayOf === n).map((d) => d.points));
          return (
            <li key={n}>
              <button
                type="button"
                className="archive-item"
                disabled={busy || dailyInProgress}
                onClick={async () => {
                  setFailed(null);
                  if (await startReplay(n)) go("game");
                  else setFailed(n);
                }}
              >
                <span className="archive-number">Dive #{n}</span>
                <span className="archive-date">{DATE_FORMAT.format(new Date(`${diveDate(n)}T12:00:00Z`))}</span>
                <span className="archive-score">
                  {daily ? `${daily.points} pts` : best >= 0 ? `Replay best ${best}` : "Not played"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {dives.length > shown.length && (
        <button type="button" className="px-btn px-btn-ghost px-btn-wide" onClick={() => setShowAll(true)}>
          Show all {dives.length}
        </button>
      )}
      {failed !== null && <p className="card-note">Dive #{failed} couldn&rsquo;t be loaded. Check your connection and try again.</p>}
      {(busy || dailyInProgress) && <p className="card-note">Finish the dive you&rsquo;re on first.</p>}
    </section>
  );
}

function PracticeCard() {
  const { state, dailyInProgress, startPractice } = useGame();
  const go = useGo();
  const [category, setCategory] = useState<CategoryId | "">("");
  const practising = isDiving(state) && !dailyInProgress;
  return (
    <section className="panel card practice" aria-labelledby="practice-title">
      <h2 className="label" id="practice-title">
        Practice dives
      </h2>
      <p className="card-text">As many as you like, from all {QUESTION_COUNT} questions or one subject. They count half towards your career rank.</p>
      {practising ? (
        <button type="button" className="px-btn px-btn-ghost px-btn-wide" onClick={() => go("game")}>
          Continue practice dive
        </button>
      ) : (
        <>
          <label className="field">
            <span className="field-label">Subject</span>
            <select className="px-select" value={category} disabled={dailyInProgress} onChange={(e) => setCategory(e.target.value as CategoryId | "")}>
              <option value="">Every subject (seven different ones)</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.nameAr}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="px-btn px-btn-ghost px-btn-wide"
            disabled={dailyInProgress}
            onClick={() => {
              startPractice(category ? { category } : {});
              go("game");
            }}
          >
            Practice dive
          </button>
        </>
      )}
      {dailyInProgress && <p className="card-note">Finish today&rsquo;s dive first.</p>}
    </section>
  );
}

/** A friend's challenge from the link that opened the page: their questions, their score to beat. */
function ChallengeCard() {
  const { state, dailyInProgress, pendingChallenge, acceptChallenge, dismissChallenge } = useGame();
  const go = useGo();
  if (!pendingChallenge) return null;
  const busy = isDiving(state);
  const n = pendingChallenge.questionIds.length;
  return (
    <section className="panel card challenge" aria-labelledby="challenge-title">
      <h2 className="label" id="challenge-title">
        A friend challenged you
      </h2>
      <p className="card-text">
        Dive the same {n} {n === 1 ? "question" : "questions"} as a practice dive
        {pendingChallenge.points !== null ? `, and try to beat their ${pendingChallenge.points} points` : ""}.
      </p>
      <div className="card-actions">
        <button
          type="button"
          className="px-btn"
          disabled={busy}
          onClick={() => {
            acceptChallenge();
            go("game");
          }}
        >
          Take the challenge
        </button>
        <button type="button" className="px-btn px-btn-ghost" onClick={dismissChallenge}>
          Not now
        </button>
      </div>
      {busy && <p className="card-note">{dailyInProgress ? "Finish today’s dive first." : "Finish your practice dive first."}</p>}
    </section>
  );
}

/**
 * Shown on the home screen while a dive is under way (after the back button, say): the breath
 * does not stop for the home screen, so say so and offer the way back, or out of a practice dive.
 */
function DiveUnderway() {
  const { state, dailyInProgress, leaveDive } = useGame();
  const go = useGo();
  if (!isDiving(state)) return null;
  const seconds = Math.ceil(timeLeft(state) / 1000);
  const timed = state.phase === "answering" || state.phase === "preview";
  return (
    <section className="panel card underway" role="status" aria-labelledby="underway-title">
      <h2 className="label" id="underway-title">
        {dailyInProgress ? "Today's dive is under way" : "Your practice dive is under way"}
      </h2>
      <p className="card-text">
        Question {state.round + 1} of {state.questions.length}.{" "}
        {timed ? `Your breath is still running: ${seconds} ${seconds === 1 ? "second" : "seconds"} left.` : "Your breath is paused."}
      </p>
      <div className="underway-actions">
        <button type="button" className="px-btn px-btn-wide" onClick={() => go("game")}>
          Back to the dive
        </button>
        {!dailyInProgress && (
          <button type="button" className="px-btn px-btn-ghost" onClick={leaveDive}>
            Leave it
          </button>
        )}
      </div>
    </section>
  );
}

export function HomeScreen() {
  const openSheet = useSheets();
  const { rankProgress } = useGame();
  return (
    <>
      <TopBar />
      <SkyScene className="sky-home" diverAboard>
        <Logo />
        <p className="tagline">Seven questions with many right answers. The rarer your answer, the deeper you dive, and the finer the pearl you bring up.</p>
        <div className="hero-cta">
          <BeginDescent />
        </div>
      </SkyScene>
      <main className="sea">
        <div className="column">
          <DiveUnderway />
          <ChallengeCard />
          <DailyCard />
          <RankPlaque points={rankProgress.points} onExplain={() => openSheet("ranks")} />
          <FriendsCard />
          <PracticeCard />
          <ArchiveCard />

          <section className="section" aria-labelledby="grades-title">
            <h2 className="label" id="grades-title">
              How far an answer takes you
            </h2>
            <ul className="grades">
              {GRADES.map((g) => (
                <li key={g} className="grades-row" data-grade={g}>
                  <Sprite name={GRADE_SPRITE[g]} scale={3} className="grades-emblem" />
                  <span className="grades-name">
                    <TitleText id={g} />
                    <span className="grades-desc">{GRADE_STYLE[g].description}</span>
                  </span>
                  <span className="grades-points">{gradePoints(g)} pts</span>
                  <span className="grades-depth">{formatMetres(calculateDepth(gradePoints(g)))}</span>
                </li>
              ))}
            </ul>
            <p className="section-text">
              An answer&rsquo;s grade comes from how rare it is, judged once for every answer: the same answer always earns the same grade. A wrong answer, or none, scores nothing. The titles are
              game labels for rarity, not qualifications.
            </p>
          </section>

          <section className="section" aria-labelledby="stages-title">
            <h2 className="label" id="stages-title">
              The sea and its pearls
            </h2>
            <ol className="stages">
              {STAGES.map((s) => {
                const pearl = STAGE_PEARLS[s.id];
                return (
                  <li key={s.id} className="stages-row" data-stage={s.id}>
                    <span className="stages-depth">{formatMetres(s.from)}</span>
                    <span className="stages-name">
                      {s.name}
                      <span className="stages-ar" lang="ar">
                        {s.nameAr}
                      </span>
                    </span>
                    <span className="stages-pearl" data-real={pearl.real || undefined}>
                      {pearl.name}
                      {!pearl.real && <span className="stages-legend">legendary</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="section-text">
              Your score decides how deep you go (10 m a point), and the deepest stage you reach decides the pearl you surface with. Five are
              real grades of Gulf pearl; Durrat al-ʿIlm is a legend made up for this game.
            </p>
          </section>

          <section className="section" aria-labelledby="steps-title">
            <h2 className="label" id="steps-title">
              Each question
            </h2>
            <ol className="steps">
              <li>
                <span className="steps-n">1</span> Read it: {Math.round(PREVIEW_MS / 1000)} seconds.
              </li>
              <li>
                <span className="steps-n">2</span> Type one answer, in English, transliteration or Arabic, before your breath runs out:{" "}
                {Math.round(ANSWER_MS / 1000)} seconds.
              </li>
              <li>
                <span className="steps-n">3</span> Sink by its grade, and dive on to the next question.
              </li>
            </ol>
            <button type="button" className="px-btn px-btn-ghost" onClick={() => openSheet("help")}>
              Full rules
            </button>
          </section>

          <p className="draft-note">
            The questions are drafts with a source for every answer, awaiting review by scholars. An answer missing from our list is never
            marked wrong for that alone: it is checked, or kept for a person to review.{" "}
            <button type="button" className="link-btn" onClick={() => openSheet("about")}>
              About the answers
            </button>
          </p>
        </div>
      </main>
    </>
  );
}
