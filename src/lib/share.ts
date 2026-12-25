import type { DiveMode, RoundResult } from "./game";
import { GRADE_STYLE } from "./labels";
import { calculateDepth, calculateTotal, formatAverage, MAX_SCORE, scholarlyRank } from "./scoring";
import { MESSAGES, type Messages } from "../i18n/messages";
import { inLanguage } from "../i18n/names";
import { pearlFor } from "./sea";

/** Plain-text summary of a dive for pasting into a chat, in the interface language. */
export function shareText(dive: { mode: DiveMode; diveNumber: number | null; results: readonly RoundResult[]; easy?: boolean }, t: Messages = MESSAGES.en): string {
  const points = calculateTotal(dive.results.map((r) => r.points));
  const depth = calculateDepth(points);
  const title = (dive.mode === "daily" && dive.diveNumber !== null ? t.shareTitleDaily(dive.diveNumber) : t.shareTitlePractice) + (dive.easy ? t.shareEasy : "");
  const trail = dive.results
    .map((r) => (r.grade ? GRADE_STYLE[r.grade].emoji : r.outcome === "pending" ? "❔" : "✖️"))
    .join(" ");
  const pearl = pearlFor(depth, points);
  const scholarly = scholarlyRank(dive.results.map((r) => (r.outcome === "accepted" ? r.grade : null)));
  return [
    title,
    t.shareDived(t.metres(depth), points, MAX_SCORE),
    pearl.id === "empty" ? t.shareEmpty : t.sharePearl(inLanguage(t.lang, pearl), pearl.real),
    scholarly.rank && scholarly.average !== null ? t.shareRank(t.titles[scholarly.rank], formatAverage(scholarly.average)) : t.shareNoRank,
    trail,
  ].join("\n");
}
