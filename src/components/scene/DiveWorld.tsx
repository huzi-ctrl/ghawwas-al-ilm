"use client";

// The sea a dive goes down through, from the dhow at the surface to the Shoreless Sea. The
// diver stays at a fixed point on screen and the whole water column moves past them: each
// answer's descent slides the column up by the metres the answer earned, so markers, stage
// boundaries and sea life pass by on the way down.

import { memo, useMemo, type CSSProperties } from "react";
import { DEPTH_MARKERS, pressureAt } from "@/data/tips";
import { GRADES, gradePoints } from "@/lib/grades";
import { calculateDepth, MAX_DEPTH } from "@/lib/scoring";
import { STAGES, stageFor } from "@/lib/sea";
import { markerText, StageName, useT, type Messages } from "@/i18n";
import { seededRandom } from "@/lib/questions";
import { Sprite } from "../pixel/PixelArt";
import type { SpriteName } from "../pixel/sprites";
import { useDhow } from "./Scenery";

/** Pixels on screen for each metre of depth. */
export const PX_PER_METRE = 1.1;
const SEA_FLOOR = MAX_DEPTH + 500;

/** Water colour at each stage start, darkening with depth. */
const WATER: [number, [number, number, number]][] = [
  [0, [31, 150, 170]],
  [1000, [18, 104, 134]],
  [2000, [14, 72, 112]],
  [2500, [10, 44, 84]],
  [3500, [7, 22, 52]],
  [6000, [6, 10, 30]],
  [7500, [4, 6, 18]],
];

export function waterColour(metres: number): string {
  const d = Math.max(0, Math.min(metres, 7500));
  for (let i = 1; i < WATER.length; i++) {
    const [d1, c1] = WATER[i];
    const [d0, c0] = WATER[i - 1];
    if (d <= d1) {
      const t = (d - d0) / (d1 - d0);
      const [r, g, b] = c0.map((v, j) => Math.round(v + (c1[j] - v) * t));
      return `rgb(${r} ${g} ${b})`;
    }
  }
  return "rgb(4 6 18)";
}

interface Life {
  sprite: SpriteName;
  metres: number;
  /** Horizontal position, % of the width. */
  x: number;
  scale: number;
  drift: "left" | "right" | "bob" | "still";
  flip?: boolean;
}

/** Sea life and seabed features for each stage, placed the same way on every visit. */
const LIFE_BY_STAGE: Record<string, { sprites: SpriteName[]; drift: Life["drift"][] }> = {
  shallows: { sprites: ["school", "fish", "seagrass", "starfish", "crab", "seahorse"], drift: ["left", "right", "still", "still", "still", "bob"] },
  banks: { sprites: ["pearlBed", "oyster", "school", "crab", "seagrass", "fish"], drift: ["still", "still", "right", "still", "still", "left"] },
  reefs: { sprites: ["coral", "brainCoral", "turtle", "octopus", "school", "coral"], drift: ["still", "still", "right", "bob", "left", "still"] },
  deep: { sprites: ["ray", "whale", "jellyfish", "school", "ray"], drift: ["left", "right", "bob", "left", "right"] },
  darkness: { sprites: ["angler", "jellyGlow", "jellyfish", "angler"], drift: ["right", "bob", "bob", "left"] },
  shoreless: { sprites: ["jellyGlow", "whale", "angler", "jellyGlow"], drift: ["bob", "left", "right", "bob"] },
};

function placeLife(): Life[] {
  const random = seededRandom(1405);
  const out: Life[] = [];
  STAGES.forEach((stage, i) => {
    const end = STAGES[i + 1]?.from ?? MAX_DEPTH + 300;
    const { sprites, drift } = LIFE_BY_STAGE[stage.id];
    const count = stage.id === "shallows" ? 9 : 7;
    for (let n = 0; n < count; n++) {
      const k = n % sprites.length;
      const metres = stage.from + 60 + ((end - stage.from - 120) * (n + random() * 0.8)) / count;
      // Keep most life to the sides, clear of the question card.
      const side = n % 2 === 0;
      const x = side ? 2 + random() * 18 : 74 + random() * 18;
      out.push({ sprite: sprites[k], metres, x, scale: sprites[k] === "whale" ? 3 : 3, drift: drift[k], flip: !side });
    }
  });
  return out;
}

const LIFE = placeLife();
const TICKS = Array.from({ length: Math.floor(MAX_DEPTH / 100) + 1 }, (_, i) => i * 100);

/** Stage boundaries, real-depth markers and the ruler: drawn once, in a layer that fades out under the HUD. */
const SeaLabels = memo(function SeaLabels({ t }: { t: Messages }) {
  return (
    <>
      {STAGES.slice(1).map((s) => (
        <div key={s.id} className="world-stage-line" style={{ top: s.from * PX_PER_METRE }} data-stage={s.id}>
          <span className="world-stage-name">
            <span className="world-stage-depth">{t.metres(s.from)}</span> <StageName stage={s} />
          </span>
        </div>
      ))}
      {DEPTH_MARKERS.map((m) => {
        const { label, text } = markerText(t, m);
        return (
          <p key={m.metres} className="world-marker" style={{ top: m.metres * PX_PER_METRE }} title={text}>
            <span className="world-marker-depth">{t.metres(m.metres)}</span> {label}
          </p>
        );
      })}
      <div className="world-ruler" aria-hidden>
        {TICKS.map((m) => (
          <span key={m} className="world-tick" data-major={m % 500 === 0 || undefined} style={{ top: m * PX_PER_METRE }}>
            {m % 500 === 0 && m > 0 ? <span className="world-tick-label">{m.toLocaleString("en-GB")}</span> : null}
          </span>
        ))}
      </div>
    </>
  );
});

/** Sea life and the sea floor: drawn once. */
const SeaLife = memo(function SeaLife() {
  return (
    <>
      {LIFE.map((l, i) => (
        <span key={i} className="world-life" data-drift={l.drift} data-flip={l.flip || undefined} style={{ top: l.metres * PX_PER_METRE, left: `${l.x}%` }}>
          <Sprite name={l.sprite} scale={l.scale} />
        </span>
      ))}
      <div className="world-floor" style={{ top: SEA_FLOOR * PX_PER_METRE }}>
        <Sprite name="pearlBed" scale={4} className="world-floor-bed" />
        <Sprite name="heroDurrah" scale={3} className="world-floor-pearl" />
        <Sprite name="pearlBed" scale={4} className="world-floor-bed" />
      </div>
    </>
  );
});

export interface DiveWorldProps {
  /** The diver has just gone over the side: a splash at the surface. */
  splash?: boolean;
  /** Where the camera is: "boat" shows the dhow at the surface; "dive" follows the diver down. */
  view: "boat" | "dive";
  /** The diver's depth in metres. */
  depth: number;
  /** While a question is open: show how far each grade would take the diver. */
  showGrades: boolean;
  /** The answer just given, shown beside the diver as it sinks. */
  sinking?: { label: string; metres: number; grade: string | null } | null;
  /** The diver is moving (kicks and bubbles). */
  moving?: boolean;
}

export function DiveWorld({ view, depth, showGrades, sinking, moving, splash }: DiveWorldProps) {
  const dhow = useDhow();
  const t = useT();
  const camera = view === "boat" ? -220 : depth;
  const stage = stageFor(depth);
  const style = {
    "--cam": camera * PX_PER_METRE,
    "--depth": depth * PX_PER_METRE,
    "--water": waterColour(depth),
    "--dark": Math.min(0.82, depth / 8000),
  } as CSSProperties;
  const gradeLines = useMemo(
    () =>
      GRADES.map((g) => ({
        id: g,
        label: t.titles[g],
        metres: calculateDepth(gradePoints(g)),
      })),
    [t]
  );

  return (
    <div className="world" style={style} data-view={view} data-stage={stage.id} aria-hidden>
      <div className="world-light" />
      <div className="world-track">
        <div className="world-sky">
          <Sprite name="moon" scale={4} className="world-moon" />
          <Sprite name="star" scale={2} className="world-star world-star-a" />
          <Sprite name="star" scale={1} className="world-star world-star-b" />
          <Sprite name="cloud" scale={4} className="world-cloud" />
          <Sprite name="town" scale={3} className="world-town" />
        </div>
        <div className="world-surface" />
        <div className="world-dhow" data-rank={dhow.rank}>
          <Sprite name={dhow.sprite} scale={3} />
        </div>
        <div className="world-rope" />
        {splash && <span className="world-splash" />}
        <SeaLife />
        {showGrades &&
          gradeLines.map((g) => (
            <div key={g.id} className="world-grade" data-grade={g.id} style={{ top: (depth + g.metres) * PX_PER_METRE }}>
              <span className="world-grade-label">
                <span>{g.label}</span> <bdi dir="ltr">+{t.metres(g.metres)}</bdi>
              </span>
            </div>
          ))}
      </div>
      <div className="world-labels">
        <div className="world-track">
          <SeaLabels t={t} />
        </div>
      </div>
      <div className="world-diver" data-moving={moving || undefined} data-jump={splash || undefined} data-view={view}>
        <Sprite name="diver" scale={3} />
        <span className="world-bubbles">
          <span />
          <span />
          <span />
        </span>
        {sinking && view === "dive" && (
          <span className="world-sinking" data-grade={sinking.grade ?? undefined} dir={t.dir}>
            <span className="world-sinking-text" dir="auto">
              &ldquo;{sinking.label}&rdquo;
            </span>
            {sinking.metres > 0 && <span className="world-sinking-m">▼ {t.metres(sinking.metres)}</span>}
          </span>
        )}
      </div>
      <p className="world-pressure">{t.pressure(pressureAt(depth))}</p>
    </div>
  );
}
