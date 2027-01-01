import { describe, expect, it } from "vitest";
import urdu from "../data/questions.ur.json";
import { authorNames, isBookQuestion, titleForms } from "./bookTitles";
import { gameReducer, initialGameState, type CheckOutcome, type GameState } from "./game";
import { getQuestion, QUESTIONS, type Question } from "./questions";
import { addUrdu, type UrduBank } from "./urdu";
import { indexQuestion, leavesAuthorOpen, suggestAnswer, validateAnswer, validateReply } from "./validation";

const withUrdu = structuredClone(QUESTIONS) as Question[];
addUrdu(withUrdu, urdu as unknown as UrduBank);
const books = withUrdu.filter(isBookQuestion);
const q = (id: string) => getQuestion(id)!;
const ARABIC = /[؀-ۿ]/;

/** What a typed answer gets: the book's id, "which?" when the author is asked for, or null. */
function got(question: Question, typed: string): string | null {
  const r = validateAnswer(question, typed);
  return r.status === "ambiguous" ? "which?" : r.status === "accepted" ? r.answer.id : null;
}

describe("a title that several books share", () => {
  it("is never right on its own, and is right with its author, in every question about books", () => {
    const wrong: string[] = [];
    let titles = 0;
    for (const question of books) {
      for (const script of ["latin", "arabic"] as const) {
        const index = indexQuestion(question, script);
        for (const [key, sharing] of index.books!.shared) {
          titles++;
          const typed = sharing.flatMap(titleForms).find((form) => {
            const r = ARABIC.test(form) === (script === "arabic") && validateAnswer(question, form);
            return r && r.status === "ambiguous" && r.answers === sharing;
          });
          if (!typed) {
            wrong.push(`${question.id}: nothing typed asks about ${key}`);
            continue;
          }
          for (const book of sharing) {
            const names = authorNames(book).filter((name) => ARABIC.test(name) === (script === "arabic"));
            if (!names.length) wrong.push(`${question.id}: no ${script} author for ${book.id}`);
            for (const name of names) {
              const r = validateReply(question, typed, name);
              if (r.status !== "accepted" || r.answer.id !== book.id) wrong.push(`${question.id}: ${typed} + ${name} → ${r.status === "accepted" ? r.answer.id : r.status}, not ${book.id}`);
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(titles).toBeGreaterThan(150);
  }, 60_000);

  it("asks however well known one of the books is, in any letters and with a slip", () => {
    for (const typed of ["Al-Hidayah", "al hidaya", "Hidayah", "الهداية", "ہدایہ"]) expect(got(q("books-fiqh"), typed), typed).toBe("which?");
    for (const typed of ["Fath al-Bari", "fathul bari", "فتح الباري"]) expect(got(q("hadith-commentaries"), typed), typed).toBe("which?");
    for (const typed of ["Al-Ahkam al-Sultaniyah", "Ahkam Sultaniyya", "Ahkaam al Sultaniyya"]) expect(got(q("books-fiqh"), typed), typed).toBe("which?");
    for (const typed of ["Kitab al-Sunnah", "al-Sunnah", "كتاب السنة", "السنة"]) expect(got(q("books-aqidah"), typed), typed).toBe("which?");
  });

  it("takes the author in the player's own words", () => {
    const fiqh = q("books-fiqh");
    for (const typed of ["Al-Hidayah by al-Marghinani", "hidaya marghinani", "Hidayah of Imam Marghinany", "Marghinani's Hidayah", "Al-Hidayah (al-Marghinani)", "الهداية للمرغيناني", "ہدایہ از مرغینانی"]) {
      expect(got(fiqh, typed), typed).toBe("al-hidayah");
    }
    expect(got(fiqh, "al-Hidayah al-Kalwadhani")).toBe("al-hidayah-of-abu-al-khattab");
    expect(got(fiqh, "الكافي لابن قدامة")).toBe("al-kafi-of-ibn-qudamah");
    expect(got(q("books-sirah"), "Ibn Kathir's Sirah Nabawiyyah")).toBe("al-sirah-al-nabawiyyah-of-ibn-kathir");
  });

  it("does not take another author for the one meant", () => {
    for (const typed of ["Al-Hidayah al-Bukhari", "Al-Hidayah Hanafi", "Al-Hidayah ibn", "Al-Kafi al-Kulayni"]) expect(got(q("books-fiqh"), typed), typed).toBe(null);
  });

  it("is right on its own where only one book on the question's list has it", () => {
    expect(got(q("books-hanafi"), "Al-Hidayah")).toBe("al-hidayah");
    expect(got(q("books-hanbali"), "Al-Mughni")).toBe("al-mughni");
    expect(got(q("books-maliki"), "Al-Muwatta")).toBe("al-muwatta");
    // One author's books, and questions that are not about books, never ask.
    expect(got(q("books-century-5"), "Fiqh al-Lughah")).not.toBe("which?");
    for (const question of withUrdu.filter((x) => !isBookQuestion(x))) {
      for (const a of question.answers) expect(validateAnswer(question, a.text).status, `${question.id}: ${a.text}`).not.toBe("ambiguous");
    }
  }, 60_000);

  it("is not offered as 'Did you mean …?'", () => {
    expect(suggestAnswer(q("books-fiqh"), "Radd al-Muhtarr")?.id ?? "radd-al-muhtar").toBe("radd-al-muhtar");
    expect(got(q("books-fiqh"), "Ahkaam Sultaaniya")).toBe("which?");
  });

  it("knows when the checker's match leaves the author open", () => {
    const fiqh = q("books-fiqh");
    const hidayah = fiqh.answers.find((a) => a.id === "al-hidayah")!;
    expect(leavesAuthorOpen(fiqh, hidayah, "The Guidance")).toBe(true);
    expect(leavesAuthorOpen(fiqh, hidayah, "The Guidance by al-Marghinani")).toBe(false);
    expect(leavesAuthorOpen(fiqh, fiqh.answers.find((a) => a.id === "fiqh-al-sunnah")!, "Sunnah")).toBe(false);
  });
});

describe("being asked for the author in a dive", () => {
  const T0 = 1_000_000;
  const answering = (checkAvailable = false): GameState => {
    const s = gameReducer(initialGameState, { type: "start", questions: [q("books-fiqh")], now: T0, checkAvailable });
    return gameReducer(s, { type: "tick", now: s.phaseEndsAt! });
  };

  it("uses no try, holds the breath once to read, and keeps what was typed", () => {
    const s = answering();
    const now = s.now + 1_000;
    const left = s.phaseEndsAt! - now;
    const asked = gameReducer(s, { type: "submit", input: "Al-Hidayah", now });
    expect(asked).toMatchObject({ phase: "answering", draft: "Al-Hidayah", results: [], notice: { input: "Al-Hidayah", ambiguous: true } });
    expect(asked.unlistedTries ?? 0).toBe(0);
    expect(asked.lastWrong ?? null).toBeNull();
    expect(asked.phaseEndsAt! - asked.heldUntil!).toBe(left);
    const again = gameReducer(asked, { type: "submit", input: "Al-Hidayah", now });
    expect(again.phaseEndsAt! - now).toBe(left);
    expect(again.notice?.ambiguous).toBe(true);
  });

  it("takes the title with its author, or the author alone", () => {
    const s = answering();
    const asked = gameReducer(s, { type: "submit", input: "Al-Hidayah", now: s.now + 1_000 });
    for (const input of ["Al-Hidayah al-Marghinani", "al-Marghinani"]) {
      const done = gameReducer(asked, { type: "submit", input, now: s.now + 3_000 });
      expect(done.results[0], input).toMatchObject({ outcome: "accepted", answerId: "al-hidayah" });
    }
  });

  it("does not count a shared title as right, or wrong, when the breath runs out", () => {
    const s = answering();
    const asked = gameReducer(s, { type: "submit", input: "Al-Hidayah", now: s.now + 1_000 });
    expect(gameReducer(asked, { type: "tick", now: asked.phaseEndsAt! }).results[0].outcome).toBe("timeout");
  });

  it("asks too when the checker says it is a shared title, and gives the try back", () => {
    const s = answering(true);
    const checking = gameReducer(s, { type: "submit", input: "The Guidance", now: s.now + 1_000 });
    expect(checking.phase).toBe("checking");
    const result: CheckOutcome = { kind: "ambiguous" };
    const asked = gameReducer(checking, { type: "checkResult", result, now: s.now + 5_000 });
    expect(asked).toMatchObject({ phase: "answering", unlistedTries: 0, notice: { ambiguous: true } });
  });
});
