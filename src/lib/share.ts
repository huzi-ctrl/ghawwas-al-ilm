import type { DiveMode, RoundResult } from "./game";
import { GRADE_STYLE } from "./labels";
import { calculateDepth, calculateTotal, formatAverage, MAX_SCORE, scholarlyRank } from "./scoring";
import { formatMetres, pearlFor } from "./sea";
import { TITLES } from "./titles";

/** Plain-text summary of a dive for pasting into a chat. */
export function shareText(dive: { mode: DiveMode; diveNumber: number | null; results: readonly RoundResult[] }): string {
  const points = calculateTotal(dive.results.map((r) => r.points));
  const depth = calculateDepth(points);
  const title =
    dive.mode === "daily" && dive.diveNumber !== null
      ? `Ghawwas al-Ilm غوّاص العلم, Dive #${dive.diveNumber}`
      : "Ghawwas al-Ilm غوّاص العلم, practice dive";
  const trail = dive.results
    .map((r) => (r.signature ? "✨" : r.grade ? GRADE_STYLE[r.grade].emoji : r.outcome === "pending" ? "❔" : "✖️"))
    .join(" ");
  const pearl = pearlFor(depth, points);
  const scholarly = scholarlyRank(dive.results.map((r) => (r.outcome === "accepted" ? r.grade : null)));
  return [
    title,
    `I dived ${formatMetres(depth)}: ${points} of ${MAX_SCORE} points.`,
    pearl.id === "empty" ? "I came up with an empty shell." : `I brought up a ${pearl.name} pearl${pearl.real ? "" : " (a legendary pearl)"}.`,
    scholarly.rank && scholarly.average !== null
      ? `Scholarly rank: ${TITLES[scholarly.rank].label} (average grade ${formatAverage(scholarly.average)} of 6).`
      : "No scholarly rank: none of my answers scored.",
    trail,
    ...(dive.results.some((r) => r.signature) ? ["✨ = a signature answer, the one hand-picked answer to its question."] : []),
  ].join("\n");
}
