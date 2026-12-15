import { memo } from "react";
import { DIGITS, PALETTE, SPRITES, type SpriteName } from "./sprites";

interface Run {
  x: number;
  y: number;
  w: number;
  fill: string;
}

/** Merges each row's neighbouring same-colour pixels into one rectangle. */
function runsOf(map: readonly string[], palette: Record<string, string> = PALETTE): Run[] {
  const runs: Run[] = [];
  map.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === ch) w++;
      runs.push({ x, y, w, fill: palette[ch] ?? "#ff00ff" });
      x += w;
    }
  });
  return runs;
}

const runCache = new Map<SpriteName, Run[]>();

function spriteRuns(name: SpriteName): Run[] {
  let runs = runCache.get(name);
  if (!runs) {
    runs = runsOf(SPRITES[name]);
    runCache.set(name, runs);
  }
  return runs;
}

interface SpriteProps {
  name: SpriteName;
  /** Screen pixels per art pixel (overridable with CSS width/height). */
  scale?: number;
  className?: string;
  /** Accessible name; without one the sprite is decorative. */
  title?: string;
}

/** One sprite from the game's pixel art. */
export const Sprite = memo(function Sprite({ name, scale = 3, className, title }: SpriteProps) {
  const map = SPRITES[name];
  const w = map[0].length;
  const h = map.length;
  return (
    <svg
      className={className}
      width={w * scale}
      height={h * scale}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {spriteRuns(name).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
});

/** The same sprite drawn inside another SVG (for charts), its top-left corner at x, y. */
export function SpriteGroup({ name, x, y, scale = 1 }: { name: SpriteName; x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} shapeRendering="crispEdges">
      {spriteRuns(name).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </g>
  );
}

export function spriteSize(name: SpriteName): { w: number; h: number } {
  return { w: SPRITES[name][0].length, h: SPRITES[name].length };
}

/** Sunset bands for the big score, top row to bottom. */
const DIGIT_ROWS = ["#fff8de", "#fff0b5", "#ffe28c", "#ffd267", "#ffbe4a", "#ffa63f", "#ff8c3b", "#ff7339"];

/** A number in big striped pixel digits. */
export function PixelNumber({ value, className, label }: { value: number; className?: string; label: string }) {
  const chars = String(Math.max(0, Math.round(value))).split("");
  const width = chars.length * 7 - 1;
  const cells: { x: number; y: number; w: number }[] = [];
  chars.forEach((ch, i) => {
    DIGITS[ch].forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        if (row[x] !== "#") {
          x++;
          continue;
        }
        let w = 1;
        while (row[x + w] === "#") w++;
        cells.push({ x: i * 7 + x, y, w });
        x += w;
      }
    });
  });
  return (
    <svg
      className={className}
      viewBox={`0 0 ${width + 0.7} 8.7`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      focusable="false"
    >
      <g fill="#140d33" transform="translate(0.7 0.7)">
        {cells.map((c, i) => (
          <rect key={i} x={c.x} y={c.y} width={c.w} height={1} />
        ))}
      </g>
      {cells.map((c, i) => (
        <rect key={i} x={c.x} y={c.y} width={c.w} height={0.72} fill={DIGIT_ROWS[c.y]} />
      ))}
    </svg>
  );
}
