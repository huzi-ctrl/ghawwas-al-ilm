// How answer grades read in the interface. Colours live in CSS ([data-grade]).

import type { GradeId } from "./grades";

export interface GradeStyle {
  /** Plain-language rarity of an answer with this grade. */
  description: string;
  /** Used in the shareable result line. */
  emoji: string;
}

export const GRADE_STYLE: Record<GradeId, GradeStyle> = {
  layman: { description: "An answer almost anyone could give", emoji: "⚪" },
  talib: { description: "A well-known answer", emoji: "🟤" },
  alim: { description: "A good answer that takes some knowledge", emoji: "🟢" },
  mufti: { description: "An uncommon answer", emoji: "🔵" },
  muftiAmm: { description: "A rare answer", emoji: "🟣" },
  shaykhAlIslam: { description: "An exceptionally rare answer", emoji: "🟡" },
};

export { formatDepth, formatMetres } from "./sea";
