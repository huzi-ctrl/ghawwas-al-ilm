"use client";

import { useT } from "@/i18n";
import type { Messages } from "@/i18n/messages";
import { RANKS, rankFor, rankIndex, standing, PRACTICE_DAILY_CAP, type Rank } from "@/lib/progression";
import { useGame } from "../GameProvider";
import { Sprite } from "../pixel/PixelArt";
import { RANK_SPRITE } from "../pixel/sprites";

/** A career rank's title, for an element of its own: always in Arabic, except for players who chose Urdu. */
function rankTitle(t: Messages, rank: Rank) {
  return t.lang === "ur" ? { lang: "ur", dir: "rtl", children: t.titles[rank.id] } : { lang: "ar", dir: "rtl", children: rank.title };
}

/** The player's rank: its emblem and title, and the way to the next rank. */
export function RankPlaque({ points, compact = false, onExplain }: { points: number; compact?: boolean; onExplain?: () => void }) {
  const { rank, next, into, span, fraction } = standing(points);
  const t = useT();
  return (
    <div className="plaque" data-rank={rank.id} data-compact={compact || undefined}>
      <Sprite name={RANK_SPRITE[rank.id]} scale={compact ? 3 : 4} className="plaque-emblem" />
      <div className="plaque-body">
        <p className="plaque-label">{t.yourCareerRank}</p>
        <p className="plaque-title" {...rankTitle(t, rank)} />
        {t.lang === "en" && rank.label !== rank.title && <p className="plaque-en">{rank.label}</p>}
        {next ? (
          <>
            <div
              className="plaque-bar"
              role="progressbar"
              aria-label={t.progressNextRank}
              aria-valuemin={0}
              aria-valuemax={span}
              aria-valuenow={into}
            >
              <span style={{ width: `${Math.round(fraction * 1000) / 10}%` }} />
            </div>
            <p className="plaque-next">
              {t.ofPointsTo(points, next.threshold, <span className="plaque-next-title" {...rankTitle(t, next)} />)}
            </p>
          </>
        ) : (
          <p className="plaque-next">{t.highestRank(points)}</p>
        )}
        {onExplain && (
          <button type="button" className="link-btn plaque-help" onClick={onExplain}>
            {t.howRanksWork}
          </button>
        )}
      </div>
    </div>
  );
}

/** What the dive just added to the player's rank, with a celebration when a rank is reached. */
export function RankCreditNote({ diveId }: { diveId: string }) {
  const { lastCredit } = useGame();
  const t = useT();
  if (!lastCredit || lastCredit.diveId !== diveId) return null;
  const rose = rankIndex(lastCredit.after) > rankIndex(lastCredit.before);
  const reached = rankFor(lastCredit.after);
  return (
    <>
      {rose && (
        <p className="rankup" data-rank={reached.id} role="status">
          <Sprite name={RANK_SPRITE[reached.id]} scale={3} />
          <span>
            {t.newRank}
            <span className="rankup-title" {...rankTitle(t, reached)} />
          </span>
        </p>
      )}
      <p className="card-text">
        {lastCredit.gained > 0 ? t.rankAdded(lastCredit.gained) : t.rankAddedNone}{" "}
        {lastCredit.mode === "practice" && (lastCredit.gained > 0 ? t.practiceHalf(PRACTICE_DAILY_CAP) : t.practiceUsedUp(PRACTICE_DAILY_CAP))}
      </p>
    </>
  );
}

/** All six ranks with their thresholds, the rules, and what the titles are not. */
export function RankLadder({ points }: { points: number }) {
  const current = rankIndex(points);
  const t = useT();
  return (
    <>
      <ol className="rank-ladder">
        {RANKS.map((rank, i) => (
          <li key={rank.id} className="rank-step" data-rank={rank.id} data-state={i < current ? "passed" : i === current ? "current" : "ahead"}>
            <Sprite name={RANK_SPRITE[rank.id]} scale={3} />
            <span className="rank-step-title" {...rankTitle(t, rank)} />
            <span className="rank-step-en">{t.lang === "en" && rank.label !== rank.title ? rank.label : ""}</span>
            <span className="rank-step-points">{rank.threshold === 0 ? t.rankStart : t.pts(rank.threshold)}</span>
          </li>
        ))}
      </ol>
      <p className="sheet-text">{t.rankRules(PRACTICE_DAILY_CAP)}</p>
      <p className="sheet-text">{t.rankThreeThings}</p>
      <p className="sheet-note rank-disclaimer">{t.rankDisclaimer}</p>
    </>
  );
}
