// The six titles used by the answer grades, the dive rank and the career rank, from the first
// to the last: Layman, Student of Knowledge, Scholar, Mufti, Grand Mufti, Shaykh al-Islam.
// They are playful game labels for how rare an answer is or how far a player has come, not
// religious qualifications or scholarly credentials.

import type { TitleId } from "../config/rules";

export type { TitleId };

export interface Title {
  id: TitleId;
  /** How the title is written in the interface. */
  label: string;
  /** The title in Arabic script. */
  ar: string;
  /** The title in Urdu. */
  ur: string;
}

export const TITLES: Record<TitleId, Title> = {
  layman: { id: "layman", label: "Layman", ar: "العامّي", ur: "عامی" },
  talib: { id: "talib", label: "Student of Knowledge", ar: "طالب العلم", ur: "طالبِ علم" },
  alim: { id: "alim", label: "Scholar", ar: "العالم", ur: "عالم" },
  mufti: { id: "mufti", label: "Mufti", ar: "المفتي", ur: "مفتی" },
  muftiAmm: { id: "muftiAmm", label: "Grand Mufti", ar: "المفتي العام", ur: "مفتیِ اعظم" },
  shaykhAlIslam: { id: "shaykhAlIslam", label: "Shaykh al-Islam", ar: "شيخ الإسلام", ur: "شیخ الاسلام" },
};

export function isTitleId(value: unknown): value is TitleId {
  return typeof value === "string" && value in TITLES;
}

export const TITLE_DISCLAIMER =
  "These titles are playful game labels for how rare an answer is or how far you have come. They are not religious qualifications or scholarly credentials.";
