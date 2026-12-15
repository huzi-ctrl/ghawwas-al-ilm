// Original pixel art for Ghawwas al-Ilm, drawn as character maps: one character per
// pixel, "." for transparent, other characters looked up in PALETTE. Rendered as SVG by
// <PixelArt>, so the art stays crisp at any size.

import type { RankId } from "@/lib/progression";
import type { GradeId } from "@/lib/grades";
import type { PearlId } from "@/lib/sea";
import { PEARL_COLOURS, PEARL_SPRITES, type PearlSpriteName } from "./pearlArt";

export const PALETTE: Record<string, string> = {
  k: "#0b1530", // outline
  w: "#ffffff",
  e: "#fff1c1", // pearl cream
  c: "#a8f4ff", // light cyan
  C: "#3fc9e3", // cyan
  b: "#5aa8ff", // blue
  B: "#2c62c9", // deep blue
  g: "#86f2cc", // mint
  G: "#2fb487", // sea green
  y: "#ffd35c", // gold
  Y: "#e5962f", // dark gold
  o: "#ff9a3d", // lantern glow
  p: "#ff8cc8", // pink
  P: "#c4479b", // magenta
  v: "#c3a2ff", // violet
  V: "#7d55d6", // deep violet
  s: "#f0dcb4", // sail canvas
  S: "#b48a57", // shell
  n: "#7a4b2a", // timber
  N: "#4e2d17", // dark timber
  m: "#8090ab", // grey
  q: "#ffb59e", // sunlit cloud
  Q: "#b9708f", // cloud shade
  "*": "currentColor",
  ...PEARL_COLOURS,
};

export type SpriteName =
  | "bubbles"
  | "fish"
  | "school"
  | "seahorse"
  | "jellyfish"
  | "oyster"
  | "miss"
  | "lantern"
  | "dhow"
  | "moon"
  | "star"
  | "cloud"
  | "cloudSmall"
  | "iconMenu"
  | "iconClose"
  | "iconSoundOn"
  | "iconSoundOff"
  | "iconGear"
  | "iconPlay"
  | "iconShare"
  | "iconChevron"
  | "rankLayman"
  | "rankTalib"
  | "rankAlim"
  | "rankMufti"
  | "rankMuftiAmm"
  | "rankShaykh"
  | PearlSpriteName;

/** Plankton: a drift of bubbles. */
const bubbles = [
  "........kk..",
  ".......kwck.",
  ".......kcck.",
  "........kk..",
  "............",
  ".kkkk.......",
  "kwccck......",
  "kcccck...kk.",
  "kcccCk..kwck",
  "kccCCk..kcCk",
  ".kkkk....kk.",
  "............",
];

/** Too Clever: a single small fish. */
const fish = [
  "...kkkkk......",
  ".kkgggggkk..kk",
  "kwkgggggggkkgk",
  "kkggggggggggGk",
  "kgGGGGGGGGkkGk",
  ".kkGGGGGkk..kk",
  "...kkkkk......",
];

const minnow = [".kkkk.k", "kwbbbkb", "kbBBBkb", ".kkkk.k"];

function compose(width: number, height: number, parts: [string[], number, number][]): string[] {
  const grid = Array.from({ length: height }, () => Array<string>(width).fill("."));
  for (const [map, x, y] of parts) {
    map.forEach((row, dy) =>
      [...row].forEach((ch, dx) => {
        if (ch !== "." && grid[y + dy]?.[x + dx] !== undefined) grid[y + dy][x + dx] = ch;
      })
    );
  }
  return grid.map((r) => r.join(""));
}

/** Schooler: three minnows swimming together. */
const school = compose(16, 13, [
  [minnow, 1, 0],
  [minnow, 9, 4],
  [minnow, 2, 8],
]);

/** Rare: a seahorse. */
const seahorse = [
  "...kkk....",
  "..kvvvk...",
  "kkkvwkvk..",
  "kvvvvvvk..",
  ".kkkvvvVk.",
  "...kvvvVkk",
  "..kvvvvVVk",
  "..kvvvvVk.",
  "...kvvvVk.",
  "...kvvVk..",
  "....kvVk..",
  "..kk.kVk..",
  ".kVk.kVk..",
  ".kVVVVk...",
  "..kkkk....",
];

/** Deep Cut: a jellyfish from the dark water. */
const jellyfish = [
  "...kkkkk...",
  ".kkpppppkk.",
  "kppwpppppPk",
  "kpwppppppPk",
  "kppppppppPk",
  "kPPPPPPPPPk",
  ".kkkkkkkkk.",
  ".kp.kp.kp..",
  "..kp.kp.kp.",
  ".kp.kp.kp..",
  "..kp.kp.kp.",
  ".k..k..k...",
];

/** An open oyster holding a pearl. */
const oyster = [
  "..kkkkkkkkkk..",
  ".kSSsSSsSSsSk.",
  "kSsSSsSSsSSsSk",
  ".kkkkkkkkkkkk.",
  "..............",
  ".....kkkk.....",
  "....kweeek....",
  "kk..keeeek..kk",
  "kSk..keek..kSk",
  "kSSkkkkkkkkSSk",
  ".kSSsSSsSSsSk.",
  "..kkkkkkkkkk..",
];

/** No answer: a small cross. */
const miss = ["kk...kk", "kmk.kmk", ".kmkmk.", "..kmk..", ".kmkmk.", "kmk.kmk", "kk...kk"];

/** A fanous (Ramadan lantern), the game's guiding light. */
const lantern = [
  "....k....",
  "...kyk...",
  "....k....",
  "...kkk...",
  "..kyyyk..",
  ".kyYyYyk.",
  "kyYoooYyk",
  "kyowwwoyk",
  "kyowwwoyk",
  "kyYoooYyk",
  ".kyYyYyk.",
  "..kyyyk..",
  "...kyk...",
  "..kkkkk..",
  "...kkk...",
];

/** A dhow with a lateen sail. */
const dhow = [
  "...........k............",
  "..........kk............",
  ".........kssk...........",
  "........ksssk...........",
  ".......kssssk...........",
  "......ksssssk...........",
  ".....kssssssk...........",
  "....ksssssssk...........",
  "...kssssssssk...........",
  "..ksssssssssk...........",
  ".kkkkkkkkkkkkn..........",
  "............n...........",
  "kk..........n.........kk",
  "knnnnnnnnnnnnnnnnnnnnnnk",
  ".knNnnNnnNnnNnnNnnNnnnk.",
  "..kkkkkkkkkkkkkkkkkkkk..",
];

const moon = [
  "...eeee..",
  ".eeee....",
  ".eee.....",
  "eee......",
  "eee......",
  "eee......",
  ".eee.....",
  ".eeee....",
  "...eeee..",
];

const star = ["..e..", "..e..", "eeeee", "..e..", "..e.."];

const cloud = [
  "......qqqq......",
  "...qqqqqqqqq....",
  ".qqqqqqqqqqqqqq.",
  "QQQQQQQQQQQQQQQQ",
  "..QQQQ..QQQQQ...",
];

const cloudSmall = ["...qqqq...", ".qqqqqqqq.", "QQQQQQQQQQ", ".QQQ..QQ.."];

// Icons use "*" (currentColor) so CSS can colour them.
const iconMenu = ["***********", "***********", "...........", "...........", "***********", "***********", "...........", "...........", "***********", "***********"];
const iconClose = ["**.....**", "***...***", ".***.***.", "..*****..", "...***...", "..*****..", ".***.***.", "***...***", "**.....**"];
const iconSoundOn = [
  "....*.......",
  "...**...*...",
  "..***....*..",
  "*****..*..*.",
  "*****...*.*.",
  "*****...*.*.",
  "*****..*..*.",
  "..***....*..",
  "...**...*...",
  "....*.......",
];
const iconSoundOff = [
  "....*.......",
  "...**.......",
  "..***.......",
  "*****.*...*.",
  "*****..*.*..",
  "*****...*...",
  "*****..*.*..",
  "..***.*...*.",
  "...**.......",
  "....*.......",
];
const iconGear = [
  "....***....",
  ".*.*****.*.",
  "..*******..",
  ".****.****.",
  "****...****",
  "****...****",
  "****...****",
  ".****.****.",
  "..*******..",
  ".*.*****.*.",
  "....***....",
];
const iconPlay = ["**.....", "****...", "******.", "*******", "******.", "****...", "**....."];
const iconShare = ["....*....", "...***...", "..*****..", "....*....", "....*....", "*...*...*", "*.......*", "*.......*", "*********"];
const iconChevron = ["**....", ".**...", "..**..", "...**.", "..**..", ".**...", "**...."];

// Rank emblems, one per title, each richer than the last.
/** Layman (العامّي): a book not yet opened. */
const rankLayman = [
  "............",
  "..kkkkkkkk..",
  ".knnnnnnnnk.",
  ".knyyyyyynk.",
  ".knnnnnnnnk.",
  ".knnnyynnnk.",
  ".knnnnnnnnk.",
  ".knnnnnnnnk.",
  ".kNNNNNNNNk.",
  ".keeeeeeeek.",
  "..kkkkkkkk..",
  "............",
];
/** Student of Knowledge (طالب العلم): a reed pen (qalam) and a drop of ink. */
const rankTalib = [
  "..........kk",
  ".........ksk",
  "........kssk",
  ".......kssk.",
  "......kssk..",
  ".....kssk...",
  "....kssk....",
  "...kSSk.....",
  "..kSSk......",
  "..kkk.......",
  "kk..........",
  "kk..........",
];
/** Scholar (العالم): an open book. */
const rankAlim = [
  "............",
  ".kkkk..kkkk.",
  "keeeekkeeeek",
  "kemmeekeemek",
  "keeeekkeeeek",
  "kemmeekeemek",
  "keeeekkeeeek",
  "kemmeekeemek",
  "kGGGGkkGGGGk",
  ".kGGGGGGGGk.",
  "..kkkkkkkk..",
  "............",
];
/** Mufti (المفتي): an inkwell with a pen. */
const rankMufti = [
  ".........kk.",
  "........kek.",
  ".......kek..",
  "......kek...",
  "...kkkkk....",
  "..kbbbbbk...",
  ".kbbcbbbbk..",
  "kbbccbbbbbk.",
  "kbbbbbbbbbk.",
  "kBBBBBBBBBk.",
  ".kkkkkkkkk..",
  "............",
];
/** Grand Mufti (المفتي العام): a scroll closed with a seal. */
const rankMuftiAmm = [
  "............",
  ".kkkkkkkkkk.",
  "kvveeeeeeevk",
  "kVveeeeeeeVk",
  ".kemmmmmmek.",
  ".keeeeeeeek.",
  ".kemmmmPPek.",
  ".keeeeePpPk.",
  ".kemmmmPPek.",
  "kvveeeeeeevk",
  "kVvkkkkkkkVk",
  ".kk......kk.",
];
/** Shaykh al-Islam (شيخ الإسلام): an eight-pointed star with a pearl at its heart. */
const rankShaykh = [
  ".....kk.....",
  "....kyyk....",
  ".kkkyyyykkk.",
  ".kyyyYYyyyk.",
  ".kyyYeeYyyk.",
  "kyyYewweYyyk",
  "kyyYeweeYyyk",
  ".kyyYeeYyyk.",
  ".kyyyYYyyyk.",
  ".kkkyyyykkk.",
  "....kyyk....",
  ".....kk.....",
];

export const SPRITES: Record<SpriteName, string[]> = {
  bubbles,
  fish,
  school,
  seahorse,
  jellyfish,
  oyster,
  miss,
  lantern,
  dhow,
  moon,
  star,
  cloud,
  cloudSmall,
  iconMenu,
  iconClose,
  iconSoundOn,
  iconSoundOff,
  iconGear,
  iconPlay,
  iconShare,
  iconChevron,
  rankLayman,
  rankTalib,
  rankAlim,
  rankMufti,
  rankMuftiAmm,
  rankShaykh,
  ...PEARL_SPRITES,
};

/** Each answer grade shows the emblem of its title. */
export const GRADE_SPRITE: Record<GradeId, SpriteName> = {
  layman: "rankLayman",
  talib: "rankTalib",
  alim: "rankAlim",
  mufti: "rankMufti",
  muftiAmm: "rankMuftiAmm",
  shaykhAlIslam: "rankShaykh",
};

/** The pearl a dive brings up. */
export const PEARL_SPRITE: Record<PearlId, SpriteName> = {
  empty: "shell",
  majhulah: "pearlSeed",
  badlah: "pearlSmall",
  qulwah: "pearlWhite",
  jiwan: "pearlRose",
  danah: "pearlGolden",
  durrah: "pearlDana",
};

/** The dhow grows grander with each rank. */
export const DHOW_SPRITE: Record<RankId, SpriteName> = {
  layman: "dhowLayman",
  talib: "dhowTalib",
  alim: "dhowAlim",
  mufti: "dhowMufti",
  muftiAmm: "dhowMuftiAmm",
  shaykhAlIslam: "dhowShaykh",
};

/** A chunky 6×8 digit font for the big score. */
export const DIGITS: Record<string, string[]> = {
  "0": [".####.", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", ".####."],
  "1": ["..##..", ".###..", "..##..", "..##..", "..##..", "..##..", "..##..", ".####."],
  "2": [".####.", "##..##", "....##", "...##.", "..##..", ".##...", "##....", "######"],
  "3": [".####.", "##..##", "....##", "..###.", "....##", "....##", "##..##", ".####."],
  "4": ["...##.", "..###.", ".####.", "##.##.", "######", "...##.", "...##.", "...##."],
  "5": ["######", "##....", "#####.", "....##", "....##", "....##", "##..##", ".####."],
  "6": ["..###.", ".##...", "##....", "#####.", "##..##", "##..##", "##..##", ".####."],
  "7": ["######", "....##", "...##.", "...##.", "..##..", "..##..", ".##...", ".##..."],
  "8": [".####.", "##..##", "##..##", ".####.", "##..##", "##..##", "##..##", ".####."],
  "9": [".####.", "##..##", "##..##", "##..##", ".#####", "....##", "...##.", ".###.."],
};

/** The emblem of each rank. */
export const RANK_SPRITE: Record<RankId, SpriteName> = {
  layman: "rankLayman",
  talib: "rankTalib",
  alim: "rankAlim",
  mufti: "rankMufti",
  muftiAmm: "rankMuftiAmm",
  shaykhAlIslam: "rankShaykh",
};
