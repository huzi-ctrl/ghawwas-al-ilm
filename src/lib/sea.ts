// The sea a dive goes down through: six stages, and the pearl waiting at the bottom of each.
// The depth comes from the dive's total points (METRES_PER_POINT), so the deepest stage
// reached, and with it the pearl, is decided by the score: 0, 60, 150, 250, 350 and 600 points.
// Stage starts are in src/config/rules.ts.

import { METRES_PER_POINT, STAGE_STARTS, type StageId } from "../config/rules";

export type { StageId };

export interface Stage {
  id: StageId;
  name: string;
  nameAr: string;
  nameUr: string;
  /** Transliteration of the Arabic name. */
  translit: string;
  /** Where the stage begins, in metres. */
  from: number;
  /** One short line shown when the diver enters the stage. */
  line: string;
}

export const STAGES: readonly Stage[] = [
  {
    id: "shallows",
    name: "The Shallows",
    nameAr: "الضحضاح",
    nameUr: "اتھلا پانی",
    translit: "al-Ḍaḥḍāḥ",
    from: STAGE_STARTS.shallows,
    line: "Sunlit water over sand and seagrass. Every diver starts here.",
  },
  {
    id: "banks",
    name: "The Pearl Banks",
    nameAr: "الهيرات",
    nameUr: "صدف گاہ",
    translit: "al-Hayrāt",
    from: STAGE_STARTS.banks,
    line: "Gulf pearlers called the oyster beds hayrāt. The good pearls begin here.",
  },
  {
    id: "reefs",
    name: "The Reefs",
    nameAr: "الشِّعاب",
    nameUr: "مونگے کی چٹانیں",
    translit: "al-Shiʿāb",
    from: STAGE_STARTS.reefs,
    line: "Coral ledges and turtles: answers fewer people think of.",
  },
  {
    id: "deep",
    name: "The Open Deep",
    nameAr: "اللُّجّة",
    nameUr: "گہرا سمندر",
    translit: "al-Lujjah",
    from: STAGE_STARTS.deep,
    line: "Blue water with no floor in sight. Only uncommon answers carry you on.",
  },
  {
    id: "darkness",
    name: "The Darkness",
    nameAr: "الظلمات",
    nameUr: "ظلمات",
    translit: "al-Ẓulumāt",
    from: STAGE_STARTS.darkness,
    line: "“Darknesses, one above another” (Qur'an 24:40). Only rare answers reach this far.",
  },
  {
    id: "shoreless",
    name: "The Shoreless Sea",
    nameAr: "البحر الذي لا ساحل له",
    nameUr: "بحرِ بے کنار",
    translit: "al-Baḥr alladhī lā sāḥil lah",
    from: STAGE_STARTS.shoreless,
    line: "A sea with no shore in sight. Very few divers ever come this deep.",
  },
];

export function stageFor(metres: number): Stage {
  let found = STAGES[0];
  for (const s of STAGES) if (metres >= s.from) found = s;
  return found;
}

export function stageIndex(id: StageId): number {
  return STAGES.findIndex((s) => s.id === id);
}

export interface StageProgress {
  stage: Stage;
  next: Stage | null;
  /** Metres into the current stage, and the stage's length (null for the last stage). */
  into: number;
  span: number | null;
  /** 0–1 progress towards the next stage (1 in the last stage). */
  fraction: number;
}

export function stageProgress(metres: number): StageProgress {
  const stage = stageFor(metres);
  const next = STAGES[stageIndex(stage.id) + 1] ?? null;
  const into = Math.max(0, metres - stage.from);
  const span = next ? next.from - stage.from : null;
  return { stage, next, into, span, fraction: span ? Math.min(1, into / span) : 1 };
}

/** Stages whose start lies deeper than `from` and no deeper than `to` (the ones a descent enters). */
export function stagesEntered(from: number, to: number): Stage[] {
  return STAGES.filter((s) => s.from > from && s.from <= to);
}

// ── Pearls ─────────────────────────────────────────────────────────────────────────────────

export type PearlId = "empty" | "majhulah" | "badlah" | "qulwah" | "jiwan" | "danah" | "durrah";

export interface Pearl {
  id: PearlId;
  name: string;
  nameAr: string;
  nameUr: string;
  /** False for the legendary pearl, which exists only in this game. */
  real: boolean;
  /** How rare the pearl is in this game. */
  rarity: string;
  description: string;
  /** Where the description comes from. */
  source: string;
}

export const EMPTY_SHELL: Pearl = {
  id: "empty",
  name: "An empty shell",
  nameAr: "محارة فارغة",
  nameUr: "خالی سیپ",
  real: true,
  rarity: "No pearl",
  description: "Many oysters hold no pearl at all, and some days a whole crew brought none up.",
  source: "“Servants of the Pearl”, Aramco World, September/October 1990.",
};

/** The pearl at the bottom of each stage. Five are real Gulf pearl grades; the last is a legend made up for the game. */
export const STAGE_PEARLS: Record<StageId, Pearl> = {
  shallows: {
    id: "majhulah",
    name: "Majhūlah",
    nameAr: "مجهولة",
    nameUr: "المجہولہ",
    real: true,
    rarity: "Common",
    description: "“The unknown one”: a large, irregular pearl. Merchants said one sometimes hid a perfect pearl beneath its surface.",
    source: "“Servants of the Pearl”, Aramco World, September/October 1990.",
  },
  banks: {
    id: "badlah",
    name: "Badlah",
    nameAr: "البدلة",
    nameUr: "البدلہ",
    real: true,
    rarity: "Uncommon",
    description: "A good pearl that is not quite round. Gulf traders ranked it fifth in quality.",
    source: "“اللؤلؤ .. فتنة ساحرة تسبح في مياه الخليج”, al-Ittihad (Abu Dhabi), 2010.",
  },
  reefs: {
    id: "qulwah",
    name: "Qulwah",
    nameAr: "القولوة",
    nameUr: "القولوہ",
    real: true,
    rarity: "Rare",
    description: "Not perfectly round, but counted among the good grades of Gulf pearl.",
    source: "“اللؤلؤ .. فتنة ساحرة تسبح في مياه الخليج”, al-Ittihad (Abu Dhabi), 2010.",
  },
  deep: {
    id: "jiwan",
    name: "Jīwan",
    nameAr: "الجيون",
    nameUr: "الجیون",
    real: true,
    rarity: "Very rare",
    description: "Rose-tinted white, perfectly round and pure in lustre: the pearl merchants held up as the ideal.",
    source: "“Servants of the Pearl”, Aramco World, 1990; al-Ittihad, 2010.",
  },
  darkness: {
    id: "danah",
    name: "Dānah",
    nameAr: "الدانة",
    nameUr: "الدانہ",
    real: true,
    rarity: "Exceptional",
    description: "Large, round and even: the top of the traditional grading. A perfect one keeps rolling on a flat surface.",
    source: "Sultan al-Amimi at the Sharjah International Book Fair, reported in al-Bayan, November 2026.",
  },
  shoreless: {
    id: "durrah",
    name: "Durrat al-ʿIlm",
    nameAr: "درّة العلم",
    nameUr: "دُرّۃ العلم",
    real: false,
    rarity: "Legendary",
    description: "The Pearl of Knowledge: a legendary pearl made up for this game. No pearl of this name exists in the real pearl trade.",
    source: "Fictional, created for Ghawwas al-Ilm.",
  },
};

export const ALL_PEARLS: readonly Pearl[] = [EMPTY_SHELL, ...STAGES.map((s) => STAGE_PEARLS[s.id])];

/** The pearl a dive brings up: none without points, otherwise the pearl of the deepest stage reached. */
export function pearlFor(metres: number, points: number): Pearl {
  if (points <= 0) return EMPTY_SHELL;
  return STAGE_PEARLS[stageFor(metres).id];
}

/** The fewest points that bring up each stage's pearl. */
export function pearlMinPoints(stage: Stage): number {
  return Math.ceil(stage.from / METRES_PER_POINT);
}

/** The next pearl above a total and the points still needed for it (null at the top). */
export function nextPearl(points: number): { pearl: Pearl; needed: number } | null {
  // Any points at all bring up the first stage's pearl; an empty dive brings up only a shell.
  if (points <= 0) return { pearl: STAGE_PEARLS[STAGES[0].id], needed: 1 - points };
  const next = STAGES.find((s) => pearlMinPoints(s) > points);
  return next ? { pearl: STAGE_PEARLS[next.id], needed: pearlMinPoints(next) - points } : null;
}

/** "4,450 m" (en-GB grouping). */
export function formatMetres(metres: number): string {
  return `${Math.round(metres).toLocaleString("en-GB")} m`;
}

/** A depth below the surface: "−4,450 m" (or "0 m"). */
export function formatDepth(metres: number): string {
  return metres === 0 ? "0 m" : `−${formatMetres(metres)}`;
}
