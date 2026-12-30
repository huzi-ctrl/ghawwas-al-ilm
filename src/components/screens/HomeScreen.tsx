"use client";

import { useState } from "react";
import { ANSWER_MS, isDiving, PREVIEW_MS, timeLeft } from "@/lib/game";
import { CATEGORIES, type CategoryId } from "@/lib/questions";
import { GRADES, gradePoints } from "@/lib/grades";
import { calculateDepth, QUESTIONS_PER_GAME } from "@/lib/scoring";
import { STAGE_PEARLS, STAGES } from "@/lib/sea";
import { dailyStreakInfo, STREAK_SAVER_DIVES } from "@/lib/stats";
import { dailyDiveId, EASY_ANSWER_SECONDS, EASY_READ_SECONDS } from "@/lib/easy";
import { pearlText, stageText, useT } from "@/i18n";
import { Logo } from "../brand/Logo";
import { EasyOffer } from "../chrome/EasyOffer";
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

const DATE_OPTIONS: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" };

/** The main button aboard: begin today's dive, carry on with it, or see its report. */
function BeginDescent() {
  const { state, today, todayDaily, dailyInProgress, startDaily, showDive } = useGame();
  const go = useGo();
  const t = useT();
  if (!today) return null;
  if (dailyInProgress) {
    return (
      <button type="button" className="px-btn px-btn-hero" onClick={() => go("game")}>
        {t.continueToday}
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
        {t.todaysReport}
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
      {t.beginDescent}
    </button>
  );
}

function DailyCard() {
  const { state, today, todayDaily, dailyInProgress, history, settings } = useGame();
  const t = useT();
  const easy = settings.easy;
  const { days: streak, saved } = today ? dailyStreakInfo(history, today, easy) : { days: 0, saved: [] as number[] };
  return (
    <section className="panel card daily" aria-labelledby="daily-title">
      <p className="label daily-date">{today ? t.todayDate(new Intl.DateTimeFormat(t.locale, DATE_OPTIONS).format(new Date(`${diveDate(today)}T12:00:00Z`))) : t.today}</p>
      {!today ? (
        <p className="card-text">{t.findingToday}</p>
      ) : (
        <>
          <h2 className="daily-number" id="daily-title">
            {easy ? t.easyDiveNumber(today) : t.diveNumber(today)}
          </h2>
          {dailyInProgress ? (
            <p className="card-text">{t.dailyOnQuestion(state.round + 1, state.questions.length)}</p>
          ) : todayDaily ? (
            <>
              <p className="card-text">{t.dailyDone(t.metres(calculateDepth(todayDaily.points)), todayDaily.points)}</p>
              <p className="trail" aria-label={t.answersByGradeAria}>
                {todayDaily.grades.map((g, i) => (
                  <Sprite key={i} name={g ? GRADE_SPRITE[g] : "miss"} scale={2} title={g ? t.titles[g] : t.noPoints} />
                ))}
              </p>
              <NextDive />
            </>
          ) : (
            <p className="card-text">
              {easy
                ? t.dailyIntro(QUESTIONS_PER_GAME, EASY_READ_SECONDS, EASY_ANSWER_SECONDS)
                : t.dailyIntro(QUESTIONS_PER_GAME, Math.round(PREVIEW_MS / 1000), Math.round(ANSWER_MS / 1000))}
            </p>
          )}
          {isDiving(state) && !dailyInProgress && <p className="card-note">{t.finishPracticeFirst}</p>}
          {streak > 0 && (
            <p className="streak">
              {t.streak(streak)}
              {saved.length > 0 && <span className="streak-saved"> {t.streakSaved(saved[0], STREAK_SAVER_DIVES)}</span>}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** Every daily dive before today, newest first: replay one as a practice dive. */
function ArchiveCard() {
  const { today, history, state, dailyInProgress, startReplay, settings } = useGame();
  const go = useGo();
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const [failed, setFailed] = useState<number | null>(null);
  if (today < 2) return null;
  const dives = Array.from({ length: today - 1 }, (_, i) => today - 1 - i);
  const shown = showAll ? dives : dives.slice(0, 7);
  const busy = isDiving(state);
  return (
    <section className="panel card archive" aria-labelledby="archive-title">
      <h2 className="label" id="archive-title">
        {t.pastDives}
      </h2>
      <p className="card-text">{t.pastDivesText}</p>
      <ul className="archive-list">
        {shown.map((n) => {
          const daily = history.find((d) => d.id === dailyDiveId(n, settings.easy));
          const best = Math.max(-1, ...history.filter((d) => d.replayOf === n && !!d.easy === settings.easy).map((d) => d.points));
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
                <span className="archive-number">{settings.easy ? t.easyDiveNumber(n) : t.diveNumber(n)}</span>
                <span className="archive-date">{new Intl.DateTimeFormat(t.locale, DATE_OPTIONS).format(new Date(`${diveDate(n)}T12:00:00Z`))}</span>
                <span className="archive-score">{daily ? t.pts(daily.points) : best >= 0 ? t.replayBest(best) : t.notPlayed}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {dives.length > shown.length && (
        <button type="button" className="px-btn px-btn-ghost px-btn-wide" onClick={() => setShowAll(true)}>
          {t.showAll(dives.length)}
        </button>
      )}
      {failed !== null && <p className="card-note">{t.diveCouldNotLoad(failed)}</p>}
      {(busy || dailyInProgress) && <p className="card-note">{t.finishCurrentFirst}</p>}
    </section>
  );
}

function PracticeCard() {
  const { state, dailyInProgress, startPractice } = useGame();
  const go = useGo();
  const [category, setCategory] = useState<CategoryId | "">("");
  const t = useT();
  const practising = isDiving(state) && !dailyInProgress;
  return (
    <section className="panel card practice" aria-labelledby="practice-title">
      <h2 className="label" id="practice-title">
        {t.practiceTitle}
      </h2>
      <p className="card-text">{t.practiceText(QUESTION_COUNT)}</p>
      {practising ? (
        <button type="button" className="px-btn px-btn-ghost px-btn-wide" onClick={() => go("game")}>
          {t.continuePractice}
        </button>
      ) : (
        <>
          <label className="field">
            <span className="field-label">{t.subject}</span>
            <select className="px-select" value={category} disabled={dailyInProgress} onChange={(e) => setCategory(e.target.value as CategoryId | "")}>
              <option value="">{t.everySubject}</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {t.lang === "ur" ? c.nameUr : t.lang === "ar" ? `${c.nameAr} · ${c.name}` : `${c.name} · ${c.nameAr}`}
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
            {t.practiceDive}
          </button>
        </>
      )}
      {dailyInProgress && <p className="card-note">{t.finishTodayFirst}</p>}
    </section>
  );
}

/** A friend's challenge from the link that opened the page: their questions, their score to beat. */
function ChallengeCard() {
  const { state, dailyInProgress, pendingChallenge, acceptChallenge, dismissChallenge } = useGame();
  const go = useGo();
  const t = useT();
  if (!pendingChallenge) return null;
  const busy = isDiving(state);
  const n = pendingChallenge.questionIds.length;
  return (
    <section className="panel card challenge" aria-labelledby="challenge-title">
      <h2 className="label" id="challenge-title">
        {t.challengeTitle}
      </h2>
      <p className="card-text">{t.challengeText(n, pendingChallenge.points)}</p>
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
          {t.takeChallenge}
        </button>
        <button type="button" className="px-btn px-btn-ghost" onClick={dismissChallenge}>
          {t.notNow}
        </button>
      </div>
      {busy && <p className="card-note">{dailyInProgress ? t.finishTodayFirst : t.finishPracticeFirst}</p>}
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
  const t = useT();
  if (!isDiving(state)) return null;
  const seconds = Math.ceil(timeLeft(state) / 1000);
  const timed = state.phase === "answering" || state.phase === "preview";
  return (
    <section className="panel card underway" role="status" aria-labelledby="underway-title">
      <h2 className="label" id="underway-title">
        {dailyInProgress ? t.dailyUnderway : t.practiceUnderway}
      </h2>
      <p className="card-text">
        {t.questionOf(state.round + 1, state.questions.length)}
        {t.fullStop} {timed ? t.breathStillRunning(seconds) : t.breathIsPaused}
      </p>
      <div className="underway-actions">
        <button type="button" className="px-btn px-btn-wide" onClick={() => go("game")}>
          {t.backToTheDive}
        </button>
        {!dailyInProgress && (
          <button type="button" className="px-btn px-btn-ghost" onClick={leaveDive}>
            {t.leaveIt}
          </button>
        )}
      </div>
    </section>
  );
}

/** Halaqa, under the day's dive at the top of the boat: the way in to live play. */
function LiveHeroButton() {
  const { state, api } = useGame();
  const go = useGo();
  const t = useT();
  if (!api) return null;
  return (
    <button type="button" className="px-btn hero-live" disabled={isDiving(state)} onClick={() => go("room")}>
      <Sprite name="pearlWhite" scale={2} className="hero-live-pearl" />
      {t.room.menu}
    </button>
  );
}

/** Live multiplayer (Halaqa): the same questions for everyone at once, in a private room. */
function LiveRoomCard() {
  const { state, api } = useGame();
  const go = useGo();
  const t = useT();
  if (!api) return null;
  return (
    <section className="panel card live-card" aria-labelledby="live-title">
      <p className="live-string" aria-hidden>
        {(["pearlWhite", "pearlRose", "pearlGolden", "pearlWhite", "pearlDana", "pearlRose", "pearlWhite"] as const).map((p, i) => (
          <Sprite key={i} name={p} scale={2} />
        ))}
      </p>
      <h2 className="label" id="live-title">
        {t.room.title}
      </h2>
      <p className="card-text">{t.room.intro}</p>
      <button type="button" className="px-btn px-btn-wide" disabled={isDiving(state)} onClick={() => go("room")}>
        {t.room.menu}
      </button>
    </section>
  );
}

export function HomeScreen() {
  const openSheet = useSheets();
  const { rankProgress, settings } = useGame();
  const t = useT();
  return (
    <>
      <TopBar />
      <SkyScene className="sky-home" diverAboard>
        <Logo />
        <p className="tagline">{t.tagline}</p>
        <div className="hero-cta">
          <BeginDescent />
          <LiveHeroButton />
        </div>
      </SkyScene>
      <main className="sea">
        <div className="column">
          <DiveUnderway />
          <ChallengeCard />
          <DailyCard />
          <LiveRoomCard />
          <RankPlaque points={rankProgress.points} onExplain={() => openSheet("ranks")} />
          <FriendsCard />
          <PracticeCard />
          <ArchiveCard />

          <section className="section" aria-labelledby="grades-title">
            <h2 className="label" id="grades-title">
              {t.gradesTitle}
            </h2>
            <ul className="grades">
              {GRADES.map((g) => (
                <li key={g} className="grades-row" data-grade={g}>
                  <Sprite name={GRADE_SPRITE[g]} scale={3} className="grades-emblem" />
                  <span className="grades-name">
                    <TitleText id={g} />
                    <span className="grades-desc">{t.gradeDescriptions[g]}</span>
                  </span>
                  <span className="grades-points">{t.pts(gradePoints(g))}</span>
                  <span className="grades-depth">{t.metres(calculateDepth(gradePoints(g)))}</span>
                </li>
              ))}
            </ul>
            <p className="section-text">{t.gradesNote}</p>
          </section>

          <section className="section" aria-labelledby="stages-title">
            <h2 className="label" id="stages-title">
              {t.stagesTitle}
            </h2>
            <ol className="stages">
              {STAGES.map((s) => {
                const pearl = STAGE_PEARLS[s.id];
                return (
                  <li key={s.id} className="stages-row" data-stage={s.id}>
                    <span className="stages-depth">{t.metres(s.from)}</span>
                    <span className="stages-name">
                      {t.lang !== "en" ? (
                        <span lang={t.lang}>{stageText(t, s)}</span>
                      ) : (
                        <>
                          {s.name}
                          <span className="stages-ar" lang="ar">
                            {s.nameAr}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="stages-pearl" data-real={pearl.real || undefined}>
                      {pearlText(t, pearl)}
                      {!pearl.real && <span className="stages-legend">{t.legendary}</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="section-text">{t.stagesNote}</p>
          </section>

          <section className="section" aria-labelledby="steps-title">
            <h2 className="label" id="steps-title">
              {t.eachQuestion}
            </h2>
            <ol className="steps">
              <li>
                <span className="steps-n">1</span> {t.step1(settings.easy ? EASY_READ_SECONDS : Math.round(PREVIEW_MS / 1000))}
              </li>
              <li>
                <span className="steps-n">2</span> {t.step2(settings.easy ? EASY_ANSWER_SECONDS : Math.round(ANSWER_MS / 1000))}
              </li>
              <li>
                <span className="steps-n">3</span> {t.step3}
              </li>
            </ol>
            <button type="button" className="px-btn px-btn-ghost" onClick={() => openSheet("help")}>
              {t.fullRules}
            </button>
          </section>

          <p className="draft-note">
            {t.draftNote}{" "}
            <button type="button" className="link-btn" onClick={() => openSheet("about")}>
              {t.aboutTheAnswers}
            </button>
          </p>
        </div>
      </main>
      <EasyOffer />
    </>
  );
}
