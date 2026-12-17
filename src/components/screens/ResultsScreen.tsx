"use client";

import { useMemo } from "react";
import { summariseDive } from "@/lib/achievements";
import { canChallenge } from "@/lib/challenge";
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
  const summary = useMemo(() => (dive ? summariseDive(dive.results, history, dive.id) : null), [dive, history]);

  if (!dive || !summary) {
    return (
      <>
        <TopBar />
        <SkyScene className="sky-results" diverAboard>
          <p className="res-label">No dive to report yet</p>
          <p className="tagline">Finish a dive and its report will appear here.</p>
        </SkyScene>
        <main className="sea">
          <div className="column">
            <button type="button" className="px-btn px-btn-wide" onClick={() => go("home")}>
              Back to the boat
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
        <h1 className="res-label">Diving report</h1>
        <p className="res-sub">{dive.mode === "daily" ? `Dive #${dive.diveNumber}` : dive.replayOf ? `Dive #${dive.replayOf} replay` : "Practice dive"}</p>
        <p className="res-total">
          <span className="res-points">{summary.points}</span> points, <span className="res-depth">{summary.depth.toLocaleString("en-GB")} m</span> down
        </p>
      </SkyScene>

      <main className="sea report">
        <div className="column">
          {shownChallengeScore !== undefined && <ChallengeOutcome points={summary.points} theirs={shownChallengeScore} />}
          <PearlHero summary={summary} />

          <ScholarlyRankCard summary={summary} />

          <section className="panel card" aria-labelledby="grades-title">
            <h2 className="label" id="grades-title">
              Your answers by grade
            </h2>
            <GradeTable summary={summary} />
            <DiveFacts summary={summary} />
            <p className="fine">Unique valid answers are correct answers you had not given in your earlier dives on this device.</p>
          </section>

          <section className="section" aria-labelledby="stages-title">
            <h2 className="label" id="stages-title">
              Milestones
            </h2>
            <Milestones summary={summary} />
          </section>

          <div className="actions">
            <ShareResult mode={dive.mode} diveNumber={dive.diveNumber} results={dive.results} />
            {today > 0 && canChallenge(dive, today) && <ChallengeFriend questionIds={dive.questions.map((q) => q.id)} points={summary.points} />}
            {diving ? (
              <button type="button" className="px-btn px-btn-ghost" onClick={() => go("game")}>
                Back to your dive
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
                Dive again (practice)
              </button>
            )}
            <button type="button" className="px-btn px-btn-ghost" onClick={() => go("home")}>
              Back to the boat
            </button>
          </div>

          <section className="panel card rank-card" aria-labelledby="career-title">
            <h2 className="label" id="career-title">
              Your career rank
            </h2>
            <RankCreditNote diveId={dive.id} />
            <RankPlaque points={rankProgress.points} compact onExplain={() => openSheet("ranks")} />
          </section>

          <section className="section" aria-labelledby="log-title">
            <h2 className="label" id="log-title">
              How far each answer took you
            </h2>
            <DiveLog results={dive.results} />
          </section>

          <section className="section" aria-labelledby="answers-title">
            <h2 className="label" id="answers-title">
              Your answers
            </h2>
            <AnswerLog questions={dive.questions} results={dive.results} />
          </section>

          {(crowdDive ?? 0) > 0 && (
            <section className="panel card" aria-labelledby="crowd-title">
              <h2 className="label" id="crowd-title">
                Everyone on Dive #{crowdDive}
              </h2>
              <CrowdChart diveNumber={crowdDive!} questions={dive.questions} points={summary.points} online={api !== null} count={dive.mode === "daily"} />
            </section>
          )}
          {api !== null && dive.mode === "daily" && dive.diveNumber !== null && (
            <FriendsBoards dive={dive.diveNumber} points={summary.points} send={dive.diveNumber >= today - 1} />
          )}

          <section className="panel card" aria-labelledby="chart-title">
            <h2 className="label" id="chart-title">
              Your dives on this device
            </h2>
            <ScoreChart history={history} diveId={dive.id} points={summary.points} />
          </section>

          {dive.mode === "daily" && <NextDive />}
        </div>
      </main>
    </>
  );
}
