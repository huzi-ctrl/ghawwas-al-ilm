"use client";

import { useEffect, useState } from "react";
import { Typed } from "@/components/game/DiveParts";
import type { DiveSummary } from "@/lib/achievements";
import { challengeLink } from "@/lib/challenge";
import { columnsOf, compareWithCrowd, MIN_REAL_PLAYS } from "@/lib/crowd";
import { msUntilNextDive } from "@/lib/daily";
import type { DiveMode, RoundResult } from "@/lib/game";
import { GRADES, gradePoints } from "@/lib/grades";
import { GRADE_STYLE } from "@/lib/labels";
import { deeperAnswers, getAnswer, getCategory, type Question } from "@/lib/questions";
import { questionRarity } from "@/lib/rarity";
import { formatAverage, MAX_SCORE } from "@/lib/scoring";
import { formatMetres, nextPearl, pearlMinPoints, STAGE_PEARLS, STAGES } from "@/lib/sea";
import { shareDiveScore, type DiveScores } from "@/lib/remote";
import { shareText } from "@/lib/share";
import { deeperThanShare, scoreCurve } from "@/lib/stats";
import type { DiveRecord } from "@/lib/storage";
import { TITLES } from "@/lib/titles";
import { useNow, useToday } from "../clock";
import { SourceLinks, TitleText } from "../game/DiveParts";
import { PlatformShare } from "../PlatformShare";
import { Sprite, SpriteGroup, spriteSize } from "../pixel/PixelArt";
import { GRADE_SPRITE, type SpriteName } from "../pixel/sprites";

const HERO_SPRITE: Record<string, SpriteName> = {
  empty: "shell",
  majhulah: "heroMajhulah",
  badlah: "heroBadlah",
  qulwah: "heroQulwah",
  jiwan: "heroJiwan",
  danah: "heroDanah",
  durrah: "heroDurrah",
};

/** The pearl the dive brought up, large, with what it is, where it was found and the score that won it. */
export function PearlHero({ summary }: { summary: DiveSummary }) {
  const { pearl, stage, depth, points } = summary;
  const next = nextPearl(points);
  return (
    <section className="pearl-hero" data-pearl={pearl.id} aria-labelledby="pearl-name">
      <div className="pearl-hero-art">
        <Sprite name={HERO_SPRITE[pearl.id]} scale={pearl.id === "empty" ? 7 : 8} className="pearl-hero-sprite" />
      </div>
      <p className="pearl-hero-kicker">{pearl.id === "empty" ? "You surfaced with" : "You brought up"}</p>
      <h2 className="pearl-hero-name" id="pearl-name">
        {pearl.name} <span lang="ar">{pearl.nameAr}</span>
      </h2>
      <p className="pearl-hero-tags">
        <span className="pearl-tag" data-kind={pearl.real ? "real" : "legend"}>
          {pearl.real ? (pearl.id === "empty" ? "No pearl" : "A real Gulf pearl grade") : "Legendary: fictional, found only in this game"}
        </span>
        {pearl.id !== "empty" && <span className="pearl-tag">{pearl.rarity}</span>}
      </p>
      <p className="pearl-hero-text">{pearl.description}</p>
      {pearl.id !== "empty" && (
        <p className="pearl-hero-where">
          Found at {formatMetres(depth)}, in {stage.name} <span lang="ar">({stage.nameAr})</span>.
        </p>
      )}
      <p className="pearl-hero-source">{pearl.real ? `Source: ${pearl.source}` : pearl.source}</p>
      <p className="card-text pearl-hero-next">
        Your score of {points} decided the pearl.{" "}
        {next ? `${next.needed} more ${next.needed === 1 ? "point" : "points"} would have brought up ${next.pearl.name}.` : "No pearl is rarer."}
      </p>
      <ol className="rank-scale pearl-scale" aria-label="Pearls by total points">
        {STAGES.map((s) => {
          const p = STAGE_PEARLS[s.id];
          return (
            <li key={s.id} data-pearl={p.id} data-current={p.id === pearl.id || undefined}>
              <span className="rank-scale-name">{p.name}</span>
              <span className="rank-scale-min">{pearlMinPoints(s) === 0 ? "1+" : `${pearlMinPoints(s)}+`}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The scholarly rank: the average grade of the answers that scored, and the six titles it is read against. */
export function ScholarlyRankCard({ summary }: { summary: DiveSummary }) {
  const { rank, average, counted } = summary.scholarly;
  return (
    <section className="panel card report-score" aria-labelledby="score-title">
      <h2 className="label" id="score-title">
        Your scholarly rank
      </h2>
      {rank && average !== null ? (
        <>
          <p className="report-rank" data-grade={rank}>
            <Sprite name={GRADE_SPRITE[rank]} scale={3} className="report-rank-emblem" />
            <span className="report-rank-title">
              <TitleText id={rank} />
              <span className="report-rank-ar" lang="ar">
                {TITLES[rank].ar}
              </span>
            </span>
          </p>
          <p className="card-text">
            Your {counted === 1 ? "answer that scored was" : `${counted} answers that scored averaged`} grade {formatAverage(average)} of 6, nearest to{" "}
            {TITLES[rank].label}.
          </p>
        </>
      ) : (
        <p className="card-text">None of your answers scored this dive, so there is no scholarly rank to give.</p>
      )}
      <ol className="rank-scale" aria-label="Scholarly ranks by average grade">
        {GRADES.map((g, i) => (
          <li key={g} data-grade={g} data-current={g === rank || undefined}>
            <span className="rank-scale-name">
              <TitleText id={g} />
            </span>
            <span className="rank-scale-min">{i + 1}</span>
          </li>
        ))}
      </ol>
      <p className="fine">
        Each answer that scored counts by its grade, from 1 for Layman to 6 for Shaykh al-Islam; misses and answers awaiting review are left out. The
        average is rounded to the nearest title, halves up. Titles are game labels, not qualifications.
      </p>
    </section>
  );
}

/** Answers and points in each of the six grades. */
export function GradeTable({ summary }: { summary: DiveSummary }) {
  return (
    <table className="grade-table">
      <caption className="sr-only">Answers and points by grade</caption>
      <thead>
        <tr>
          <th scope="col">Grade</th>
          <th scope="col">Answers</th>
          <th scope="col">Points</th>
        </tr>
      </thead>
      <tbody>
        {[...GRADES].reverse().map((g) => (
          <tr key={g} data-grade={g} data-empty={summary.grades[g].count === 0 || undefined}>
            <th scope="row">
              <Sprite name={GRADE_SPRITE[g]} scale={2} className="grade-table-emblem" />
              <TitleText id={g} /> <span className="grade-table-each">{gradePoints(g)} each</span>
            </th>
            <td>{summary.grades[g].count}</td>
            <td>{summary.grades[g].points}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td>{summary.correct}</td>
          <td>{summary.points}</td>
        </tr>
      </tfoot>
    </table>
  );
}

/** Counts from the dive: answers given, correct, unique, awaiting review; and the depth reached. */
export function DiveFacts({ summary }: { summary: DiveSummary }) {
  const facts: [string, string][] = [
    ["Answers submitted", String(summary.submitted)],
    ["Correct answers", String(summary.correct)],
    ["Unique valid answers", `${summary.uniqueValid}`],
    ["Awaiting review", String(summary.pending)],
    ["Depth reached", formatMetres(summary.depth)],
    ["Deepest stage", summary.stage.name],
  ];
  return (
    <dl className="facts">
      {facts.map(([k, v]) => (
        <div key={k} className="facts-row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The stages passed on the way down, and the dive's achievements. */
export function Milestones({ summary }: { summary: DiveSummary }) {
  return (
    <>
      <ol className="stages-run" aria-label="Stages of the sea">
        {STAGES.map((s) => {
          const reached = summary.depth >= s.from;
          return (
            <li key={s.id} data-reached={reached || undefined} data-deepest={s.id === summary.stage.id || undefined}>
              <span className="stages-run-name">{s.name}</span>
              <span className="stages-run-ar" lang="ar">
                {s.nameAr}
              </span>
              <span className="stages-run-depth">{formatMetres(s.from)}</span>
            </li>
          );
        })}
      </ol>
      {summary.achievements.length > 0 && (
        <ul className="achievements">
          {summary.achievements.map((a) => (
            <li key={a.id}>
              <span className="achievement-title">{a.title}</span> {a.detail}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const COLUMNS = 35;

/** A spread of dive totals (bars scaled so the tallest is 1) with this dive's total marked. */
function ChartFigure({ curve, points, ariaLabel, caption }: { curve: number[]; points: number; ariaLabel: string; caption: React.ReactNode }) {
  const W = COLUMNS * 10;
  const base = 84;
  const youX = (points / MAX_SCORE) * (W - 10) + 5;
  const bands = STAGES.map((s, i) => ({ pearl: STAGE_PEARLS[s.id].id, from: pearlMinPoints(s), to: (STAGES[i + 1] ? pearlMinPoints(STAGES[i + 1]) : MAX_SCORE + 1) - 1 }));
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} 112`} className="chart-svg" role="img" aria-label={ariaLabel}>
        {curve.map((v, i) => {
          const h = Math.round(v * 30) * 2;
          return h > 0 ? <rect key={i} x={i * 10 + 1} y={base - h} width={8} height={h} className="chart-bar" /> : null;
        })}
        <rect x={0} y={base} width={W} height={2} className="chart-axis" />
        {bands.map((b) => (
          <rect key={b.pearl} x={(b.from / MAX_SCORE) * W} y={base + 5} width={((b.to - b.from + 1) / (MAX_SCORE + 1)) * W - 2} height={4} className="chart-band" data-pearl={b.pearl} />
        ))}
        <text x={0} y={108} className="chart-tick">
          0
        </text>
        <text x={W / 2} y={108} className="chart-tick" textAnchor="middle">
          350
        </text>
        <text x={W} y={108} className="chart-tick" textAnchor="end">
          700
        </text>
        <rect x={Math.round(youX) - 1} y={8} width={3} height={base - 8} className="chart-you" />
        <text x={Math.min(Math.max(youX, 14), W - 14)} y={6} className="chart-you-label" textAnchor="middle">
          YOU
        </text>
      </svg>
      <figcaption className="chart-caption">{caption}</figcaption>
    </figure>
  );
}

/** The spread of the player's own dive scores on this device, with this dive marked. */
export function ScoreChart({ history, diveId, points }: { history: DiveRecord[]; diveId: string; points: number }) {
  const scores = [...history.filter((d) => d.id !== diveId).map((d) => d.points), points];
  const compare = deeperThanShare(history.some((d) => d.id === diveId) ? history : [...history, { id: diveId, points }], { id: diveId, points });
  return (
    <ChartFigure
      curve={scoreCurve(scores, COLUMNS)}
      points={points}
      ariaLabel={`Your score of ${points} on a scale of 0 to ${MAX_SCORE}, against your other dives on this device`}
      caption={
        compare === null
          ? "Your first dive on this device. Each dive you finish adds to this chart."
          : compare.percent === 0
            ? `Not deeper than any of your other ${compare.others} ${compare.others === 1 ? "dive" : "dives"} on this device yet.`
            : `Deeper than ${compare.percent}% of your other ${compare.others} ${compare.others === 1 ? "dive" : "dives"} on this device.`
      }
    />
  );
}

/**
 * A daily dive against everyone who dived it: the real spread once enough have finished,
 * an estimate from the dive's questions before that. Counts this dive once, anonymously.
 */
export function CrowdChart({ diveNumber, questions, points, online, count }: { diveNumber: number; questions: Question[]; points: number; online: boolean; count: boolean }) {
  const todayInfo = useToday();
  const [real, setReal] = useState<DiveScores | null>(null);
  useEffect(() => {
    if (!online) return;
    let live = true;
    // Count it only on the day (or just after midnight): replays of old dives are not counted.
    const send = count && todayInfo.dive > 0 && diveNumber >= todayInfo.dive - 1;
    void shareDiveScore(diveNumber, points, send).then((s) => {
      if (live) setReal(s);
    });
    return () => {
      live = false;
    };
  }, [diveNumber, points, online, count, todayInfo.dive]);
  const c = compareWithCrowd(questions, points, real);
  const isToday = diveNumber === todayInfo.dive;
  const who = isToday ? "divers today" : `divers on Dive #${diveNumber}`;
  return (
    <ChartFigure
      curve={columnsOf(c.dist, COLUMNS)}
      points={points}
      ariaLabel={`Your score of ${points} against everyone's scores on Dive #${diveNumber}`}
      caption={
        <>
          {c.percent === 0 ? `Not deeper than other ${who} yet.` : `Deeper than ${c.percent}% of ${who}.`}{" "}
          <span className="chart-basis">
            {c.basis === "real"
              ? `From ${c.plays.toLocaleString("en-GB")} finished dives.`
              : `Estimated from this dive's questions until ${MIN_REAL_PLAYS} divers have finished${c.plays > 0 ? ` (${c.plays} so far)` : ""}.`}
          </span>
        </>
      }
    />
  );
}

const LOG_COL = 46;
const LOG_TOP = 26;
const LOG_DEPTH = 250;
const SPRITE_SCALE = 2;

/** Each answer as a line from the surface down to its grade's emblem: rarer answers lie deeper. */
export function DiveLog({ results }: { results: RoundResult[] }) {
  const ruler = 44;
  const W = results.length * LOG_COL + ruler;
  const H = LOG_TOP + LOG_DEPTH + 30;
  const y = (metres: number) => LOG_TOP + (metres / 1000) * LOG_DEPTH;
  const summary = results.map((r, i) => `${i + 1}: ${r.grade ? `${TITLES[r.grade].label}, ${formatMetres(r.points * 10)}` : "no points"}`).join("; ");

  return (
    <figure className="divelog">
      <svg viewBox={`0 0 ${W} ${H}`} className="divelog-svg" role="img" aria-label={`How far each answer took you. ${summary}.`}>
        {[0, 250, 500, 750, 1000].map((m) => (
          <g key={m}>
            {Array.from({ length: Math.floor((W - ruler) / 8) }, (_, i) => (
              <rect key={i} x={i * 8 + 2} y={y(m)} width={4} height={1} className="divelog-grid" />
            ))}
            <rect x={W - ruler + 4} y={y(m)} width={8} height={1.5} className="divelog-tick" />
            <text x={W - 2} y={y(m) + 3.5} className="divelog-label" textAnchor="end">
              {m === 0 ? "0 m" : m === 1000 ? "1 km" : `${m} m`}
            </text>
          </g>
        ))}
        <rect x={W - ruler + 4} y={LOG_TOP} width={1.5} height={LOG_DEPTH} className="divelog-tick" />
        {results.map((r, i) => {
          const cx = i * LOG_COL + LOG_COL / 2;
          const name: SpriteName = r.grade ? GRADE_SPRITE[r.grade] : r.outcome === "pending" ? "oyster" : "miss";
          const { w, h } = spriteSize(name);
          const bottom = y(r.points * 10);
          const segments = Math.max(0, Math.floor((bottom - LOG_TOP - 4) / 6));
          return (
            <g key={i} data-grade={r.grade ?? undefined} className="divelog-col">
              <text x={cx} y={14} className="divelog-num" textAnchor="middle">
                {i + 1}
              </text>
              {Array.from({ length: segments }, (_, s) => (
                <rect key={s} x={cx - 1} y={LOG_TOP + s * 6} width={2} height={4} className="divelog-line" />
              ))}
              <SpriteGroup name={name} x={cx - (w * SPRITE_SCALE) / 2} y={r.points ? bottom - (h * SPRITE_SCALE) / 2 : LOG_TOP - 3} scale={SPRITE_SCALE} />
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function statusLine(r: RoundResult): string {
  if (r.grade) return GRADE_STYLE[r.grade].description;
  switch (r.outcome) {
    case "pending":
      return "Awaiting review: not counted as wrong";
    case "skipped":
      return "Skipped";
    case "timeout":
      return "Out of breath";
    default:
      return "Not accepted";
  }
}

/** The seven answers in order, each opening up to its source and rarer alternatives. */
export function AnswerLog({ questions, results }: { questions: Question[]; results: RoundResult[] }) {
  return (
    <ol className="log">
      {results.map((r, i) => {
        const question = questions[i];
        const answer = getAnswer(question, r.answerId);
        const rarer = deeperAnswers(question, r.grade, 2);
        const label = answer ? answer.text : r.answerText ? r.answerText : r.input ? r.input : "No answer";
        return (
          <li key={question.id} className="log-row" data-grade={r.grade ?? undefined} data-outcome={r.outcome}>
            <span className="log-num" aria-hidden>
              {i + 1}
            </span>
            <div className="log-main">
              <p className="log-prompt">
                <span className="log-category">{getCategory(question.category).name}</span> {question.prompt}
              </p>
              <p className="log-answer" dir="auto">
                {answer || r.answerText ? label : r.input ? <Typed text={label} /> : label}
              </p>
              <p className="log-status">
                {r.grade && (
                  <span className="log-grade">
                    <TitleText id={r.grade} />.
                  </span>
                )}{" "}
                {statusLine(r)}
                {r.check && (r.check.verdict === "ai_accepted" || r.check.verdict === "ai_rejected") && " (checked automatically, awaiting review)"}
              </p>
              <details className="log-more">
                <summary>Details</summary>
                {r.input && (
                  <p>
                    You typed <Typed text={r.input} />.
                  </p>
                )}
                {answer?.textAr && (
                  <p lang="ar" dir="rtl" className="ar-line">
                    {answer.textAr}
                  </p>
                )}
                {r.nearMiss && <p>{r.nearMiss.note}</p>}
                {r.check?.reason && <p>{r.check.reason}</p>}
                {r.check && <SourceLinks sources={r.check.sources} />}
                {answer?.note && answer.note !== r.check?.reason && <p>{answer.note}</p>}
                {answer?.source && !answer.archive && <p className="log-source">Source: {answer.source}</p>}
                {rarer.length > 0 && (
                  <p>
                    {r.grade ? "Rarer answers: " : "Answers that counted include "}
                    {rarer.map((a, j) => {
                      const g = questionRarity(question).get(a.id)?.grade;
                      return (
                        <span key={a.id}>
                          {j > 0 && ", "}
                          <span dir="auto">{a.text}</span>
                          {g && (
                            <>
                              {" "}
                              (<TitleText id={g} />)
                            </>
                          )}
                        </span>
                      );
                    })}
                    .
                  </p>
                )}
              </details>
            </div>
            <span className="log-art" aria-hidden>
              <Sprite name={r.grade ? GRADE_SPRITE[r.grade] : r.outcome === "pending" ? "oyster" : "miss"} scale={2} />
            </span>
            <span className="log-points" aria-label={`${r.points} points`}>
              +{r.points}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function twoDigits(n: number): string {
  return String(n).padStart(2, "0");
}

/** Time left until tomorrow's dive opens (midnight UK time, by the server's clock). */
export function NextDive() {
  const now = useNow();
  const todayInfo = useToday();
  const today = todayInfo.dive;
  if (!now || !today) return null;
  const s = Math.floor(msUntilNextDive(todayInfo, now) / 1000);
  return (
    <p className="next-dive">
      Dive #{today + 1} opens in{" "}
      <span className="next-dive-time">
        {twoDigits(Math.floor(s / 3600))}:{twoDigits(Math.floor((s % 3600) / 60))}:{twoDigits(s % 60)}
      </span>
    </p>
  );
}

type CopyState = "idle" | "copied" | "manual";

/** Copies a short text summary (with a fallback box to copy by hand). */
export function ShareResult({ mode, diveNumber, results }: { mode: DiveMode; diveNumber: number | null; results: RoundResult[] }) {
  const [copy, setCopy] = useState<CopyState>("idle");
  const text = shareText({ mode, diveNumber, results });
  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("copied");
      window.setTimeout(() => setCopy("idle"), 2000);
    } catch {
      setCopy("manual");
    }
  };
  return (
    <>
      <button type="button" className="px-btn" onClick={copyResult}>
        <Sprite name="iconShare" scale={2} /> {copy === "copied" ? "Copied" : "Copy result"}
      </button>
      <PlatformShare />
      {copy === "manual" && (
        <textarea className="share-box" readOnly value={text} aria-label="Your result, ready to copy" rows={4} onFocus={(e) => e.currentTarget.select()} />
      )}
    </>
  );
}

/** Copies a link a friend can open to dive the same questions and try to beat this score. */
export function ChallengeFriend({ questionIds, points }: { questionIds: string[]; points: number }) {
  const [copy, setCopy] = useState<CopyState>("idle");
  const link = typeof window === "undefined" ? "" : challengeLink(window.location.origin, window.location.pathname, questionIds, points);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("copied");
      window.setTimeout(() => setCopy("idle"), 2000);
    } catch {
      setCopy("manual");
    }
  };
  return (
    <>
      <button type="button" className="px-btn px-btn-ghost" onClick={copyLink}>
        {copy === "copied" ? "Link copied" : "Copy challenge link"}
      </button>
      {copy === "manual" && (
        <textarea className="share-box" readOnly value={link} aria-label="Challenge link, ready to copy" rows={2} onFocus={(e) => e.currentTarget.select()} />
      )}
    </>
  );
}

/** How this practice dive went against the friend who sent the challenge. */
export function ChallengeOutcome({ points, theirs }: { points: number; theirs: number | null }) {
  if (theirs === null) return <p className="challenge-result">A friend&rsquo;s challenge: you scored {points} points.</p>;
  const verdict = points > theirs ? "You went deeper." : points < theirs ? "They went deeper this time." : "A tie, to the metre.";
  return (
    <p className="challenge-result">
      Your challenger scored {theirs} points. {verdict}
    </p>
  );
}
