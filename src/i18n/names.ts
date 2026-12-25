// Names that are written in each language beside the thing they name: categories, stages, pearls.

import type { Lang } from "./messages";

export interface Named {
  name: string;
  nameAr: string;
  nameUr: string;
}

/** The languages a player can choose, each with its own name for itself. */
export const LANGUAGES: readonly { id: Lang; name: string }[] = [
  { id: "en", name: "English" },
  { id: "ar", name: "العربية" },
  { id: "ur", name: "اردو" },
];

/** The name in this language. */
export function inLanguage(lang: Lang, named: Named): string {
  return lang === "ar" ? named.nameAr : lang === "ur" ? named.nameUr : named.name;
}
