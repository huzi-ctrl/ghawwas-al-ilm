"use client";

import { useMemo } from "react";
import { summariseDive } from "@/lib/achievements";
import { canChallenge } from "@/lib/challenge";
import { useT } from "@/i18n";
import { isDiving } from "@/lib/game";
import { useSheets } from "../chrome/Sheets";
import { TopBar } from "../chrome/TopBar";
import { useGame } from "../GameProvider";
import { useGo } from "../Nav";
import { RankCreditNote, RankPlaque } from "../rank/RankParts";
import { AnswerLog, ChallengeFriend, ChallengeOutcome, DiveFacts, DiveLog, GradeTable, Milestones, NextDive, PearlHero, ScholarlyRankCard, ScoreChart, ShareResult, CrowdChart } from "../results/ResultParts";
import { SkyScene } from "../scene/Scenery";
import { FriendsBoards } from "../friends/Friends";

/** The diving report: back aboard the dhow, with the pearl the dive brought up. */
export function ResultsScreen() {
  const { shownDive: dive, history, state, dailyInProgress, startPractice, rankProgress, today, shownChallengeScore, api } = useGame();
  // Daily dives, and replays of them, are compared with everyone who dived that day.
  const crowdDive = dive ? (dive.mode === "daily" ? dive.diveNumber : (dive.replayOf ?? null)) : null;
  const go = useGo();
  const openSheet = useSheets();
  const t = useT();
  const summary = useMemo(() => (dive ? summariseDive(dive.results, history, dive.id) : null), [dive, history]);

  if (!dive || !summary) {
    return (
      <>
        <TopBar />
        <SkyScene className="sky-results" diverAboard>
          <p className="res-label">{t.noReportYet}</p>
          <p className="tagline">{t.finishToReport}</p>
        </SkyScene>
        <main className="sea">
          <div className="column">
            <button type="button" className="px-btn px-btn-wide" onClick={() => go("home")}>
              {t.backToBoat}
            </button>
          </div>
        </main>
      </>
    );
  }

  const diving = isDiving(state);

  return (
    <>
      <TopBar />
      <SkyScene className="sky-results" diverAboard>
        <h1 className="res-label">{t.divingReport}</h1>
        <p className="res-sub">{dive.mode === "daily" ? (dive.easy ? t.easyDiveNumber(dive.diveNumber) : t.diveNumber(dive.diveNumber)) : dive.replayOf ? t.replayNumber(dive.replayOf) : t.practiceDive}{dive.mode !== "daily" && dive.easy ? ` · ${t.easyTag}` : ""}</p>
        <p className="res-total">{t.reportTotal(summary.points, summary.depth)}</p>
      </SkyScene>

      <main className="sea report">
        <div className="column">
          {shownChallengeScore !== undefined && <ChallengeOutcome points={summary.points} theirs={shownChallengeScore} />}
          <PearlHero summary={summary} />

          <ScholarlyRankCard summary={summary} />

          <section className="panel card" aria-labelledby="grades-title">
            <h2 className="label" id="grades-title">
              {t.yourAnswersByGrade}
            </h2>
            <GradeTable summary={summary} />
            <DiveFacts summary={summary} />
            <p className="fine">{t.uniqueNote}</p>
          </section>

          <section className="section" aria-labelledby="stages-title">
            <h2 className="label" id="stages-title">
              {t.milestones}
            </h2>
            <Milestones summary={summary} />
          </section>

          <div className="actions">
            <ShareResult mode={dive.mode} diveNumber={dive.diveNumber} results={dive.results} easy={dive.easy ?? false} />
            {today > 0 && canChallenge(dive, today) && <ChallengeFriend questionIds={dive.questions.map((q) => q.id)} points={summary.points} />}
            {diving ? (
              <button type="button" className="px-btn px-btn-ghost" onClick={() => go("game")}>
                {t.backToYourDive}
              </button>
            ) : (
              <button
                type="button"
                className="px-btn px-btn-ghost"
                disabled={dailyInProgress}
                onClick={() => {
                  startPractice();
                  go("game");
                }}
              >
                {t.diveAgain}
              </button>
            )}
            <button type="button" className="px-btn px-btn-ghost" onClick={() => go("home")}>
              {t.backToBoat}
            </button>
          </div>

          <section className="panel card rank-card" aria-labelledby="career-title">
            <h2 className="label" id="career-title">
              {t.yourCareerRank}
            </h2>
            <RankCreditNote diveId={dive.id} />
            <RankPlaque points={rankProgress.points} compact onExplain={() => openSheet("ranks")} />
          </section>

          <section className="section" aria-labelledby="log-title">
            <h2 className="label" id="log-title">
              {t.howFarEach}
            </h2>
            <DiveLog results={dive.results} />
          </section>

          <section className="section" aria-labelledby="answers-title">
            <h2 className="label" id="answers-title">
              {t.yourAnswers}
            </h2>
            <AnswerLog questions={dive.questions} results={dive.results} />
          </section>

          {(crowdDive ?? 0) > 0 && (
            <section className="panel card" aria-labelledby="crowd-title">
              <h2 className="label" id="crowd-title">
                {t.everyoneOnDive(crowdDive!)}
              </h2>
              <CrowdChart
                diveNumber={crowdDive!}
                questions={dive.questions}
                points={summary.points}
                online={api !== null}
                count={dive.mode === "daily"}
                easy={dive.easy ?? false}
              />
            </section>
          )}
          {/* Friends' boards compare normal daily dives; easy dives are kept off them. */}
          {api !== null && dive.mode === "daily" && dive.diveNumber !== null && !dive.easy && (
            <FriendsBoards dive={dive.diveNumber} points={summary.points} send={dive.diveNumber >= today - 1} />
          )}

          <section className="panel card" aria-labelledby="chart-title">
            <h2 className="label" id="chart-title">
              {t.yourDivesHere}
            </h2>
            <ScoreChart history={history} diveId={dive.id} points={summary.points} />
          </section>

          {dive.mode === "daily" && <NextDive />}
        </div>
      </main>
    </>
  );
}
