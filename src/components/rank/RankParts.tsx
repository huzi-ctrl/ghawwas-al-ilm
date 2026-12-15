"use client";

import { RANKS, rankFor, rankIndex, standing, PRACTICE_DAILY_CAP } from "@/lib/progression";
import { useGame } from "../GameProvider";
import { Sprite } from "../pixel/PixelArt";
import { RANK_SPRITE } from "../pixel/sprites";

const number = (n: number) => n.toLocaleString("en-GB");

/** The player's rank: its emblem and Arabic title, and the way to the next rank. */
export function RankPlaque({ points, compact = false, onExplain }: { points: number; compact?: boolean; onExplain?: () => void }) {
  const { rank, next, into, span, fraction } = standing(points);
  return (
    <div className="plaque" data-rank={rank.id} data-compact={compact || undefined}>
      <Sprite name={RANK_SPRITE[rank.id]} scale={compact ? 3 : 4} className="plaque-emblem" />
      <div className="plaque-body">
        <p className="plaque-label">Your career rank</p>
        <p className="plaque-title" lang="ar" dir="rtl">
          {rank.title}
        </p>
        {rank.label !== rank.title && <p className="plaque-en">{rank.label}</p>}
        {next ? (
          <>
            <div
              className="plaque-bar"
              role="progressbar"
              aria-label="Progress to the next rank"
              aria-valuemin={0}
              aria-valuemax={span}
              aria-valuenow={into}
            >
              <span style={{ width: `${Math.round(fraction * 1000) / 10}%` }} />
            </div>
            <p className="plaque-next">
              {number(points)} of {number(next.threshold)} points to{" "}
              <span lang="ar" className="plaque-next-title">
                {next.title}
              </span>
            </p>
          </>
        ) : (
          <p className="plaque-next">The highest rank. {number(points)} points.</p>
        )}
        {onExplain && (
          <button type="button" className="link-btn plaque-help" onClick={onExplain}>
            How ranks work
          </button>
        )}
      </div>
    </div>
  );
}

/** What the dive just added to the player's rank, with a celebration when a rank is reached. */
export function RankCreditNote({ diveId }: { diveId: string }) {
  const { lastCredit } = useGame();
  if (!lastCredit || lastCredit.diveId !== diveId) return null;
  const rose = rankIndex(lastCredit.after) > rankIndex(lastCredit.before);
  const reached = rankFor(lastCredit.after);
  return (
    <>
      {rose && (
        <p className="rankup" data-rank={reached.id} role="status">
          <Sprite name={RANK_SPRITE[reached.id]} scale={3} />
          <span>
            New rank: <span lang="ar" className="rankup-title">{reached.title}</span>
          </span>
        </p>
      )}
      <p className="card-text">
        {lastCredit.gained > 0
          ? `This dive added ${number(lastCredit.gained)} rank points.`
          : "This dive added no rank points."}{" "}
        {lastCredit.mode === "practice" &&
          (lastCredit.gained > 0
            ? `Practice dives count half, up to ${PRACTICE_DAILY_CAP} a day.`
            : `Today's practice allowance of ${PRACTICE_DAILY_CAP} is used up; tomorrow's dive counts in full.`)}
      </p>
    </>
  );
}

/** All six ranks with their thresholds, the rules, and what the titles are not. */
export function RankLadder({ points }: { points: number }) {
  const current = rankIndex(points);
  return (
    <>
      <ol className="rank-ladder">
        {RANKS.map((rank, i) => (
          <li key={rank.id} className="rank-step" data-rank={rank.id} data-state={i < current ? "passed" : i === current ? "current" : "ahead"}>
            <Sprite name={RANK_SPRITE[rank.id]} scale={3} />
            <span className="rank-step-title" lang="ar" dir="rtl">
              {rank.title}
            </span>
            <span className="rank-step-en">{rank.label !== rank.title ? rank.label : ""}</span>
            <span className="rank-step-points">{rank.threshold === 0 ? "Start" : `${number(rank.threshold)} pts`}</span>
          </li>
        ))}
      </ol>
      <p className="sheet-text">
        Every finished dive adds rank points. Today&rsquo;s dive adds its full score; a practice dive adds half its score, and
        practice can add at most {PRACTICE_DAILY_CAP} points a day. Each step is much longer than the one before:{" "}
        <span lang="ar">شيخ الإسلام</span> takes months of daily dives.
      </p>
      <p className="sheet-text">
        The same six titles name three separate things. An answer&rsquo;s grade says how rare that answer is. A dive&rsquo;s rank
        comes from that dive&rsquo;s total points. Your career rank, here, grows with every dive you finish. A rare answer
        does not change your career rank by itself.
      </p>
      <p className="sheet-note rank-disclaimer">
        These are playful game titles, not religious qualifications. Reaching one does not make anyone a scholar, a mufti or an
        authority on anything.
      </p>
    </>
  );
}
