import { describe, expect, it } from "vitest";
import urduFile from "@/data/questions.ur.json";
import { parseUrduNotes, withUrdu as withUrduOnServer } from "../../scripts/bank/urdu.mjs";
import { printedWords } from "./others";
import { getQuestion, QUESTION_BANK, type Answer, type NearMiss, type Question } from "./questions";
import { addUrdu, loadUrdu, nearMissNoteUr, withUrdu, type UrduBank } from "./urdu";
import { sameWords, validateAnswer } from "./validation";

const urdu = urduFile as unknown as UrduBank;
const plain = QUESTION_BANK.questions;
/** The bank as a player who chose Urdu has it. */
const bank = structuredClone(plain) as Question[];
addUrdu(bank, urdu);
const played = bank.filter((q) => !q.retired);

const find = (id: string) => bank.find((q) => q.id === id)!;
const urduNames = (target: Answer | NearMiss) => (target.textUr ? [target.textUr, ...(target.aliasesUr ?? [])] : []);

/** The English name of the answer a player gets, or null when it is not accepted. */
function accepted(questionId: string, input: string): string | null {
  const verdict = validateAnswer(find(questionId), input);
  return verdict.status === "accepted" ? verdict.answer.text : null;
}

describe("the questions in Urdu", () => {
  it("gives players and the server the same Urdu", () => {
    expect(bank).toEqual(withUrduOnServer(plain, urdu));
  });

  it("covers nearly every question, answer and note (`npm run bank` lists the rest)", () => {
    const share = <T>(all: T[], done: (t: T) => boolean) => all.filter(done).length / all.length;
    expect(share(played, (q) => !!q.promptUr)).toBeGreaterThan(0.97);
    expect(share(played.flatMap((q) => q.answers), (a) => !!a.textUr)).toBeGreaterThan(0.97);
    expect(share(played.flatMap((q) => q.answers).filter((a) => a.note), (a) => a.noteUr !== undefined)).toBeGreaterThan(0.97);
    expect(share(played.flatMap((q) => q.nearMisses), (m) => !!m.noteUr)).toBeGreaterThan(0.97);
  });

  it("keeps every verse, year and number of a note on a right answer", () => {
    // Numbers the Urdu writes as a word ("تیسری صدی" for the 3rd century), and dates of our own checks.
    const WORDS = [/\b[345](?:rd|th)(?=[ –])/g, /\(17 December\)/g];
    const numbers = (text: string) => (text.match(/\d+/g) ?? []).sort().join(" ");
    const wrong = new Set<string>();
    for (const a of played.flatMap((q) => q.answers)) {
      if (!a.note || !a.noteUr) continue;
      const english = [a.note, WORDS.reduce((s, w) => s.replace(w, ""), a.note)].map(numbers);
      if (!english.includes(numbers(a.noteUr))) wrong.add(`${a.note} → ${a.noteUr}`);
    }
    expect([...wrong]).toEqual([]);
  });

  it("leaves a note out only for a word whose Urdu name already gives its meaning", () => {
    const empty = played.filter((q) => q.answers.some((a) => a.noteUr === "")).map((q) => q.id);
    expect(empty.filter((id) => !id.startsWith("arabic-"))).toEqual([]);
    const sun = find("arabic-nature").answers.find((a) => a.text === "Shams");
    expect(sun).toMatchObject({ note: "Sun", textUr: "شمس (سورج)", noteUr: "" });
  });

  it("changes nothing that is scored or saved: ids, levels, English and Arabic", () => {
    // Every Urdu field's name ends in "Ur" (promptUr, textUr, noteUr …).
    const strip = <T extends object>(item: T) => Object.fromEntries(Object.entries(item).filter(([key]) => !key.endsWith("Ur")));
    const without = (q: Question) => ({ ...strip(q), answers: q.answers.map((a) => strip(a)), nearMisses: q.nearMisses.map((m) => strip(m)) });
    expect(bank.map(without)).toEqual(plain);
  });

  it("counts every Urdu name as its own answer, or asks which book", () => {
    const wrong: string[] = [];
    for (const q of played) {
      for (const answer of q.answers) {
        for (const name of urduNames(answer)) {
          const verdict = validateAnswer(q, name);
          const right = verdict.status === "accepted" ? verdict.answer.id === answer.id : verdict.status === "ambiguous" && verdict.answers.some((a) => a.id === answer.id);
          if (!right) wrong.push(`${q.id}: "${name}" (${answer.text}) → ${verdict.status === "accepted" ? verdict.answer.text : verdict.status}`);
        }
      }
    }
    // To fix one: change or remove that name in content/urdu/, then `npm run bank`.
    expect(wrong).toEqual([]);
  }, 120_000);

  it("pays at most level 2 for a word copied from the Urdu question itself", () => {
    // Words of a sentence that are also an answer's name: "or" and the letter ya, "of" and cautery (kayy).
    const homographs = new Set(["یا", "کی"]);
    const paid: string[] = [];
    for (const q of played) {
      for (const copied of printedWords(q.promptUr)) {
        if (homographs.has(copied)) continue;
        const verdict = validateAnswer(q, copied);
        // A near spelling of an answer is dealt with when the site is built (others.ts).
        if (verdict.status === "accepted" && verdict.method !== "close" && verdict.answer.level > 2) paid.push(`${q.id}: "${copied}" → ${verdict.answer.text}`);
      }
    }
    expect(paid).toEqual([]);
  }, 60_000);

  it("never counts a wrong answer's Urdu name as right, unless its English or Arabic name already is", () => {
    const wrong: string[] = [];
    for (const [i, q] of bank.entries()) {
      if (q.retired) continue;
      for (const near of q.nearMisses) {
        for (const name of urduNames(near)) {
          if (validateAnswer(q, name).status === "accepted" && validateAnswer(plain[i], name).status !== "accepted") wrong.push(`${q.id}: "${name}" (${near.text})`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("judges answers in English and Arabic exactly as before the Urdu", () => {
    const outcome = (q: Question, input: string) => {
      const v = validateAnswer(q, input);
      return v.status === "accepted" ? v.answer.id : v.status === "ambiguous" ? v.answers.map((a) => a.id).join() : v.status === "rejected" ? `rejected ${v.nearMiss?.text ?? ""}` : v.status;
    };
    let n = 0;
    for (const [i, q] of bank.entries()) {
      if (q.retired) continue;
      for (const name of [...q.answers, ...q.nearMisses].flatMap((a) => [a.text, "textAr" in a ? a.textAr : null, ...a.aliases])) {
        if (name && n++ % 5 === 0) expect(outcome(q, name), `${q.id}: ${name}`).toBe(outcome(plain[i], name));
      }
    }
  }, 120_000);

  it("tells same-named books apart by their authors when it asks which one", () => {
    for (const q of played.filter((q) => q.id.startsWith("books-"))) {
      for (const answer of q.answers) {
        const verdict = validateAnswer(q, answer.textUr ?? answer.text);
        if (verdict.status !== "ambiguous") continue;
        const labels = verdict.answers.map((a) => a.textUr);
        expect(new Set(labels).size, `${q.id}: ${labels.join(" / ")}`).toBe(labels.length);
      }
    }
  });
});

describe("the file of notes in Urdu", () => {
  it("reads one note per line, for every question or for one, and reports a bad line", () => {
    const { notes, errors } = parseUrduNotes("# a comment\n\nFez | فاس\n@arabic-clothing Fez | =\nCreed |\nFez | ٹوپی\n");
    expect([...notes]).toEqual([
      ["Fez", "فاس"],
      ["@arabic-clothing Fez", "="],
    ]);
    expect(errors).toHaveLength(2);
    // The city's note, and none for the hat, whose Urdu name says what it is.
    expect(find("geography-monuments").answers.find((a) => a.note === "Fez")?.noteUr).toBe("فاس");
    expect(find("arabic-clothing").answers.find((a) => a.note === "Fez")?.noteUr).toBe("");
  });
});

describe("answers written in Urdu", () => {
  it("accepts the everyday forms of a name: titles, blessings, joined words and spelling", () => {
    const cases: [string, string, string[]][] = [
      ["quran-baqarah", "Musa", ["موسیٰ", "موسی", "حضرت موسیٰ علیہ السلام", "سیدنا موسیٰ", "موسیٰؑ"]],
      ["quran-named-people", "Luqman", ["لقمان", "حضرت لقمان حکیم"]],
      ["sahabah-badr", "Abu Bakr al-Siddiq", ["ابوبکر", "ابو بکر صدیق", "حضرت ابوبکر صدیق رضی اللہ عنہ"]],
      ["sahabah-badr", "'Umar ibn al-Khattab", ["حضرت عمر", "عمر فاروق", "عمر بن خطاب"]],
      ["scholars-hanafi", "Abu Hanifah", ["امام ابو حنیفہ", "ابوحنیفہ", "امام اعظم"]],
      ["fiqh-obligations", "Fasting Ramadan", ["روزہ", "روزے", "روزہ رکھنا", "رمضان کے روزے"]],
      ["quran-animals", "Bee", ["شہد کی مکھی", "شہد کی مکھیاں"]],
      ["quran-makki-surahs", "Ya-Sin", ["یٰسین", "یس", "سورہ یاسین", "سورۃ یٰسین"]],
    ];
    for (const [questionId, answer, inputs] of cases) {
      const target = find(questionId).answers.find((a) => a.text === answer);
      expect(target, `${questionId}: ${answer}`).toBeDefined();
      for (const input of inputs) expect(accepted(questionId, input), `${questionId}: ${input}`).toBe(answer);
    }
  });

  it("reads Urdu typed on an Arabic keyboard, and Arabic with Urdu letters", () => {
    expect(accepted("quran-animals", "هاتهي")).toBe("Elephant");
    expect(accepted("quran-surahs", "سورۃ الکہف")).toBe("Al-Kahf");
    expect(accepted("quran-surahs", "سورة الكهف")).toBe("Al-Kahf");
  });

  it("takes an answer in any of the three languages, for the same points", () => {
    const q = find("quran-animals");
    const points = ["Ant", "نملة", "چیونٹی"].map((input) => {
      const verdict = validateAnswer(q, input);
      return verdict.status === "accepted" ? [verdict.answer.id, verdict.points] : verdict.status;
    });
    expect(new Set(points.map(String)).size).toBe(1);
  });

  it("does not take part of a name, or a different name, for an answer", () => {
    for (const input of ["ابن", "حضرت", "کا", "رضی اللہ عنہ"]) expect(accepted("sahabah-badr", input), input).toBeNull();
    // Abu Bakrah was another Companion.
    expect(accepted("sahabah-badr", "ابو بکرہ")).toBeNull();
    expect(accepted("quran-animals", "بلی")).toBeNull();
  });

  it("knows the same words in Urdu and Arabic spelling", () => {
    expect(sameWords("سورۃ الفاتحہ", "سورة الفاتحة")).toBe(true);
    expect(sameWords("گائے", "بقرة")).toBe(false);
  });
});

describe("Urdu that arrives after the game has started", () => {
  it("is added to the bank, and to a question already on screen with an answer accepted since", async () => {
    const before = getQuestion("quran-animals")!;
    expect(before.promptUr).toBeUndefined();
    const archive: Answer = { ...before.answers[0], id: "arc-1", text: "Ostrich", textAr: null, aliases: [] };
    const onScreen: Question = { ...before, answers: [...before.answers, archive] };
    expect(withUrdu(onScreen)).toBe(onScreen);
    const near = before.nearMisses[0];
    expect(nearMissNoteUr(before.id, near)).toBeNull();

    expect(await loadUrdu()).toBe(true);
    const now = withUrdu(onScreen);
    expect(now.promptUr).toBe(find("quran-animals").promptUr);
    expect(now.answers[0].textUr).toBeTruthy();
    expect(now.answers.at(-1)).toBe(archive);
    expect(validateAnswer(now, "شہد کی مکھی").status).toBe("accepted");
    expect(withUrdu(now)).toBe(now);
    // A dive saved before the Urdu was there still shows its notes in Urdu.
    expect(nearMissNoteUr(before.id, { text: near.text })).toMatch(/\p{Script=Arabic}/u);
  });
});
