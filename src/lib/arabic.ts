/**
 * The answer checker writes each new answer's name in Arabic. Now and then the model slips
 * letters of another script into it (seen 20 December 2026: "كتاب الزهد ل0 ভবিষ্যতের احمد",
 * "شرح علل الت06 అలాగే"). Such a name is not shown or matched: only a name written wholly in
 * Arabic script (with spaces, Arabic digits and light punctuation) is kept.
 */
const ARABIC_NAME = /^[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u200C\u200D\s()\-.,'"‘’«»/]+$/;
const ARABIC_LETTER = /[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF]/;

/** The Arabic name if it is written wholly in Arabic script, else null. */
export function cleanArabicName(text: string | null | undefined): string | null {
  const t = text?.trim();
  if (!t || !ARABIC_NAME.test(t) || !ARABIC_LETTER.test(t)) return null;
  return t;
}

/**
 * The checker's explanation in Arabic, if it is one: it must have Arabic letters, and no letters
 * of any script but Arabic and Latin (a name or a book title may stay in Latin letters). The
 * stretch mark in "هـ", the sign of a Hijri year, is shared between scripts, hence the extensions.
 */
export function cleanArabicText(text: string | null | undefined): string | null {
  const t = typeof text === "string" ? text.trim() : "";
  if (!t || !/\p{Script=Arabic}/u.test(t)) return null;
  if (/[^\P{L}\p{Script_Extensions=Arabic}\p{Script=Latin}]/u.test(t)) return null;
  return t;
}
