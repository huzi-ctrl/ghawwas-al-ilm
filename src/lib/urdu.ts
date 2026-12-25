// The Urdu of the questions: their prompts, the names of the answers, and the notes on right
// and wrong answers. It is built from content/urdu/ into its own file (src/data/questions.ur.json) and
// fetched only by players who chose Urdu, so nobody else downloads it.
//
// The Urdu is added to the question bank in place, by question and answer id. Everything that is
// scored or saved (ids, levels, points) stays as it is, so a dive is the same dive in any language.

import { getQuestion, QUESTION_BANK, type Answer, type NearMiss, type Question } from "./questions";
import { clearIndex } from "./validation";

/** One question's Urdu, as scripts/bank/urdu.mjs writes it. */
export interface UrduQuestion {
  prompt: string;
  stopwords?: string[];
  /** Answer id → the Urdu shown to players, then its other Urdu forms. */
  answers: Record<string, string[]>;
  /** Answer id → its note; empty when the Urdu name already says what the note does. */
  notes?: Record<string, string>;
  /** Near miss, by its English text → its note, then its Urdu forms. */
  near?: Record<string, string[]>;
  /** Added when the site is built: the Urdu names that Question.othersUr holds. */
  others?: string[];
}

export interface UrduBank {
  questions: Record<string, UrduQuestion>;
}

function addForms(target: Answer | NearMiss, forms: readonly string[]): void {
  target.textUr = forms[0];
  if (forms.length > 1) target.aliasesUr = forms.slice(1);
}

/** Adds the Urdu to these questions, in place. An answer borrowed by an `include:` line takes the Urdu of the question it came from. */
export function addUrdu(questions: readonly Question[], urdu: UrduBank): void {
  for (const q of questions) {
    const own = urdu.questions[q.id];
    if (!own) continue;
    q.promptUr = own.prompt || null;
    if (own.stopwords) q.stopwordsUr = own.stopwords;
    if (own.others) q.othersUr = own.others;
    for (const a of q.answers) {
      const source = a.from ? urdu.questions[a.from] : own;
      const forms = source?.answers[a.id];
      if (forms?.length) addForms(a, forms);
      const note = source?.notes?.[a.id];
      if (note !== undefined) a.noteUr = note;
    }
    for (const m of q.nearMisses) {
      const near = own.near?.[m.text];
      if (!near) continue;
      m.noteUr = near[0];
      if (near.length > 1) addForms(m, near.slice(1));
    }
    clearIndex(q);
  }
}

/** A question on screen (it may be a copy that carries archive answers) with the Urdu its original now has. */
export function withUrdu(question: Question): Question {
  const listed = getQuestion(question.id);
  if (!listed?.promptUr || question.promptUr) return question;
  const urdu = new Map(listed.answers.map((a) => [a.id, a]));
  return {
    ...question,
    promptUr: listed.promptUr,
    ...(listed.stopwordsUr ? { stopwordsUr: listed.stopwordsUr } : {}),
    ...(listed.othersUr ? { othersUr: listed.othersUr } : {}),
    answers: question.answers.map((a) => {
      const from = a.textUr ? undefined : urdu.get(a.id);
      if (!from?.textUr) return a;
      return { ...a, textUr: from.textUr, ...(from.aliasesUr ? { aliasesUr: from.aliasesUr } : {}), ...(from.noteUr !== undefined ? { noteUr: from.noteUr } : {}) };
    }),
    nearMisses: listed.nearMisses,
  };
}

/** A near miss's note in Urdu, looked up again for one saved before the Urdu was there. */
export function nearMissNoteUr(questionId: string, near: Pick<NearMiss, "text" | "noteUr">): string | null {
  return near.noteUr ?? getQuestion(questionId)?.nearMisses.find((m) => m.text === near.text)?.noteUr ?? null;
}

/** The website and the one-page copy fetch the file beside the page (scripts/build-web.mjs); development and the tests import it. */
async function readUrdu(): Promise<UrduBank> {
  const address = process.env.GHAWWAS_URDU;
  if (!address) return (await import("@/data/questions.ur.json")).default as unknown as UrduBank;
  const reply = await fetch(address);
  if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
  return (await reply.json()) as UrduBank;
}

let loading: Promise<boolean> | null = null;

/** Fetches the Urdu once and adds it to the bank. False if it could not be read (a later call tries again). */
export function loadUrdu(): Promise<boolean> {
  loading ??= readUrdu().then(
    (urdu) => {
      addUrdu(QUESTION_BANK.questions, urdu);
      return true;
    },
    () => {
      loading = null;
      return false;
    }
  );
  return loading;
}
