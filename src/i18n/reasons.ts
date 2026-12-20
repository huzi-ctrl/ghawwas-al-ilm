/**
 * Why an answer was not accepted (or was kept for review), for players who chose Arabic.
 * The answer checker writes its own explanation in Arabic too (`reasonAr`); the game's fixed
 * messages are translated here; anything else (a reviewer's note, an older checker reason) gives
 * way to a general Arabic line. A near miss's note from the question files is English only, so it
 * follows an Arabic line rather than being dropped (messages' nearMissNote).
 */
import { cleanArabicText } from "../lib/arabic";

export type ReasonKind = "rejected" | "nearMiss" | "pending" | "accepted";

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

/** Pending reasons that only repeat what the "not on our list yet" notice already says. */
const SAYS_NOTHING_MORE = new Set(["Saved for a reviewer to check.", "Saved for review.", "Could not be confirmed: saved for a reviewer."]);

const GENERAL: Record<ReasonKind, string | null> = {
  rejected: "ليست إجابة صحيحة لهذا السؤال.",
  nearMiss: "قريبة، لكنها ليست إجابة هذا السؤال.",
  pending: null,
  accepted: null,
};

/** What kind of reason a check's verdict carries. */
export function reasonKind(verdict: string): ReasonKind {
  if (verdict === "ai_rejected" || verdict === "reviewer_rejected") return "rejected";
  if (verdict === "pending" || verdict === "unavailable") return "pending";
  return "accepted";
}

/** The reason to show a player who chose Arabic, or null for none. */
export function reasonInArabic(reason: string | null | undefined, reasonAr: string | null | undefined, kind: ReasonKind): string | null {
  const own = typeof reasonAr === "string" ? cleanArabicText(reasonAr) : null;
  if (own) return own;
  if (typeof reason !== "string" || !reason) return null;
  if (kind === "pending" && SAYS_NOTHING_MORE.has(reason)) return null;
  const fixed = FIXED[reason];
  if (fixed) return fixed;
  const alias = /^Another way of writing (.+)\.$/.exec(reason);
  if (alias) return `طريقة أخرى لكتابة ${alias[1]}.`;
  return GENERAL[kind];
}
