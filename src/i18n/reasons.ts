/**
 * Why an answer was not accepted (or was kept for review), for players who chose Arabic or Urdu.
 * The answer checker writes its own explanation in Arabic and Urdu too (`reasonAr`, `reasonUr`);
 * the game's fixed messages are translated here; anything else (a reviewer's note, an older checker
 * reason) gives way to a general line in the player's language. A near miss's note from the question
 * files has no Arabic, so it follows an Arabic line rather than being dropped (messages' nearMissNote).
 */
import { cleanArabicText } from "../lib/arabic";

export type ReasonKind = "rejected" | "nearMiss" | "pending" | "accepted";

/** What a language's `reason` is given: the reason in English and Arabic, its kind, and the reason in Urdu. */
export type ReasonArgs = [reason: string | null | undefined, reasonAr: string | null | undefined, kind: ReasonKind, reasonUr?: string | null];

const FIXED: Record<string, string> = {
  "Saved for a reviewer to check.": "حُفظت ليراجعها مراجِع.",
  "Saved for review.": "حُفظت للمراجعة.",
  "Could not be confirmed: saved for a reviewer.": "تعذّر تأكيدها، فحُفظت لمراجِع.",
  "The answer checker did not finish its check: saved for a reviewer.": "لم تُكمل أداة الفحص فحصها، فحُفظت لمراجِع.",
  "The answer checker declined to judge this answer: saved for a reviewer.": "امتنعت أداة الفحص عن الحكم على هذه الإجابة، فحُفظت لمراجِع.",
  "The answer checker could not be reached: saved for a reviewer instead.": "تعذّر الوصول إلى أداة الفحص، فحُفظت لمراجِع.",
  "Too many answers checked from here this hour: saved for a reviewer instead.": "فُحصت إجابات كثيرة من هنا في هذه الساعة، فحُفظت لمراجِع.",
  "The answer checker has reached today's limit: saved for a reviewer instead.": "بلغت أداة الفحص حدّها لهذا اليوم، فحُفظت لمراجِع.",
  "The answer checker gave no usable verdict.": "لم تُعطِ أداة الفحص حكمًا واضحًا، فحُفظت لمراجِع.",
  "The answer checker was not sure, so a reviewer will check it.": "لم تكن أداة الفحص متأكدة، فسيراجعها مراجِع.",
  "No source from the search confirmed it, so a reviewer will check it.": "لم يؤكدها مصدر من البحث، فسيراجعها مراجِع.",
  "The answer checker could not confirm it, so a reviewer will check it.": "لم تستطع أداة الفحص تأكيدها، فسيراجعها مراجِع.",
  "Not a correct answer to this question.": "ليست إجابة صحيحة لهذا السؤال.",
  "That is not an answer.": "هذه ليست إجابة.",
  "Accepted by the answer checker.": "قبلتها أداة فحص الإجابات.",
  "The answer checker could not be reached, so your answer is saved for review.": "تعذّر الوصول إلى أداة فحص الإجابات، فحُفظت إجابتك للمراجعة.",
  "Many answers have been sent from your network this hour, so this one is kept on your device and sent for review later.":
    "أُرسلت إجابات كثيرة من شبكتك في هذه الساعة، فحُفظت هذه على جهازك وستُرسل للمراجعة لاحقًا.",
};

const FIXED_UR: Record<string, string> = {
  "Saved for a reviewer to check.": "نظرثانی کے لیے محفوظ کر لیا گیا۔",
  "Saved for review.": "نظرثانی کے لیے محفوظ کر لیا گیا۔",
  "Could not be confirmed: saved for a reviewer.": "تصدیق نہیں ہو سکی، اس لیے نظرثانی کے لیے محفوظ ہے۔",
  "The answer checker did not finish its check: saved for a reviewer.": "جانچ مکمل نہیں ہو سکی، اس لیے نظرثانی کے لیے محفوظ ہے۔",
  "The answer checker declined to judge this answer: saved for a reviewer.": "جانچنے والے پروگرام نے اس جواب کا فیصلہ نہیں کیا، اس لیے نظرثانی کے لیے محفوظ ہے۔",
  "The answer checker could not be reached: saved for a reviewer instead.": "جانچنے والے پروگرام سے رابطہ نہیں ہو سکا، اس لیے نظرثانی کے لیے محفوظ ہے۔",
  "Too many answers checked from here this hour: saved for a reviewer instead.": "اس گھنٹے میں یہاں سے بہت زیادہ جواب جانچے جا چکے ہیں، اس لیے نظرثانی کے لیے محفوظ ہے۔",
  "The answer checker has reached today's limit: saved for a reviewer instead.": "جانچنے والے پروگرام کی آج کی حد پوری ہو گئی، اس لیے نظرثانی کے لیے محفوظ ہے۔",
  "The answer checker gave no usable verdict.": "جانچنے والا پروگرام واضح فیصلہ نہیں دے سکا، اس لیے نظرثانی کے لیے محفوظ ہے۔",
  "The answer checker was not sure, so a reviewer will check it.": "جانچنے والے پروگرام کو یقین نہیں تھا، اس لیے کوئی شخص اسے دیکھے گا۔",
  "No source from the search confirmed it, so a reviewer will check it.": "تلاش میں کسی حوالے سے تصدیق نہیں ہوئی، اس لیے کوئی شخص اسے دیکھے گا۔",
  "The answer checker could not confirm it, so a reviewer will check it.": "جانچنے والا پروگرام تصدیق نہیں کر سکا، اس لیے کوئی شخص اسے دیکھے گا۔",
  "Not a correct answer to this question.": "یہ اس سوال کا درست جواب نہیں ہے۔",
  "That is not an answer.": "یہ کوئی جواب نہیں ہے۔",
  "Accepted by the answer checker.": "جواب جانچنے والے پروگرام نے قبول کیا۔",
  "The answer checker could not be reached, so your answer is saved for review.": "جانچنے والے پروگرام سے رابطہ نہیں ہو سکا، اس لیے آپ کا جواب نظرثانی کے لیے محفوظ ہے۔",
  "Many answers have been sent from your network this hour, so this one is kept on your device and sent for review later.":
    "اس گھنٹے میں آپ کے نیٹ ورک سے بہت سے جواب آ چکے ہیں، اس لیے یہ آپ کی ڈیوائس پر محفوظ ہے اور بعد میں نظرثانی کے لیے بھیجا جائے گا۔",
};

/** Pending reasons that only repeat what the "not on our list yet" notice already says. */
const SAYS_NOTHING_MORE = new Set(["Saved for a reviewer to check.", "Saved for review.", "Could not be confirmed: saved for a reviewer."]);

const GENERAL: Record<ReasonKind, string | null> = {
  rejected: "ليست إجابة صحيحة لهذا السؤال.",
  nearMiss: "قريبة، لكنها ليست إجابة هذا السؤال.",
  pending: null,
  accepted: null,
};

const GENERAL_UR: Record<ReasonKind, string | null> = {
  rejected: "یہ اس سوال کا درست جواب نہیں ہے۔",
  nearMiss: "قریب ہے، مگر اس سوال کا جواب نہیں۔",
  pending: null,
  accepted: null,
};

/** What kind of reason a check's verdict carries. */
export function reasonKind(verdict: string): ReasonKind {
  if (verdict === "ai_rejected" || verdict === "reviewer_rejected") return "rejected";
  if (verdict === "pending" || verdict === "unavailable") return "pending";
  return "accepted";
}

/** The checker's own words in the player's language, else the game's translation of the English reason. */
function reasonIn(
  reason: string | null | undefined,
  translated: string | null | undefined,
  kind: ReasonKind,
  fixed: Record<string, string>,
  anotherWay: (name: string) => string,
  general: Record<ReasonKind, string | null>
): string | null {
  const own = typeof translated === "string" ? cleanArabicText(translated) : null;
  if (own) return own;
  if (typeof reason !== "string" || !reason) return null;
  if (kind === "pending" && SAYS_NOTHING_MORE.has(reason)) return null;
  if (fixed[reason]) return fixed[reason];
  const alias = /^Another way of writing (.+)\.$/.exec(reason);
  return alias ? anotherWay(alias[1]) : general[kind];
}

/** The reason to show a player who chose Arabic, or null for none. */
export function reasonInArabic(reason: string | null | undefined, reasonAr: string | null | undefined, kind: ReasonKind): string | null {
  return reasonIn(reason, reasonAr, kind, FIXED, (name) => `طريقة أخرى لكتابة ${name}.`, GENERAL);
}

/** The reason to show a player who chose Urdu, or null for none. */
export function reasonInUrdu(reason: string | null | undefined, reasonUr: string | null | undefined, kind: ReasonKind): string | null {
  return reasonIn(reason, reasonUr, kind, FIXED_UR, (name) => `${name} لکھنے کا ایک اور طریقہ۔`, GENERAL_UR);
}
