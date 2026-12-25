import { describe, expect, it } from "vitest";
import { namesOfOthers, printedWords } from "./others";
import { getQuestion, QUESTIONS } from "./questions";
import { suggestAnswer, validateAnswer } from "./validation";

// The site build works this out for every question; the tests take a few, with the questions that know the other names.
const some = QUESTIONS.filter((q) =>
  [
    "geography-oic-members", "geography-muslim-minorities", "sahabah-later-muslims", "sahabah-first-muslims", "sahabah-commanders",
    "sahabah-aqabah", "scholars-died-6", "scholars-tafsir", "prophets-ibrahim-story", "quran-animals", "quran-creation-signs",
  ].includes(q.id)
);
const others = namesOfOthers(some);
const withOthers = (id: string) => ({ ...getQuestion(id)!, others: others.get(id) });

describe("names of other things", () => {
  it("does not take the right name of something else for a slip of an answer", () => {
    const wrong: [string, string][] = [
      ["geography-oic-members", "Zambia"], // The Gambia
      ["sahabah-later-muslims", "Uthman ibn Affan"], // 'Uthman ibn Abi al-'As
      ["scholars-died-6", "al-Tabari"], // al-Tabarsi
      ["sahabah-commanders", "Jabir ibn Abdullah"], // Jarir ibn 'Abdullah
      ["prophets-ibrahim-story", "the camel"], // the moon (qamar)
    ];
    for (const [id, typed] of wrong) {
      expect(validateAnswer(getQuestion(id)!, typed).status, `${id}: "${typed}" passes for a slip`).toBe("accepted");
      expect(validateAnswer(withOthers(id), typed), `${id}: "${typed}"`).toEqual({ status: "rejected", nearMiss: null });
      expect(suggestAnswer(withOthers(id), typed), `${id}: "${typed}"`).toBeNull();
    }
  });

  it("still forgives slips, and accepts every answer's own names", () => {
    expect(validateAnswer(withOthers("geography-oic-members"), "Gambya")).toMatchObject({ status: "accepted", answer: { text: "The Gambia" } });
    expect(validateAnswer(withOthers("scholars-died-6"), "al-Tabrsi")).toMatchObject({ status: "accepted", answer: { text: "Al-Tabarsi" } });
    for (const { id } of some) {
      const q = withOthers(id);
      for (const a of q.answers) {
        for (const name of [a.text, a.textAr, ...a.aliases]) if (name) expect(validateAnswer(q, name).status, `${id}: "${name}"`).not.toBe("rejected");
      }
    }
  });

  it("does not take a word of the question for a slip of an answer", () => {
    expect(validateAnswer(getQuestion("quran-creation-signs")!, "Qur'an")).toMatchObject({ status: "accepted", answer: { text: "Coral" } });
    expect(validateAnswer(withOthers("quran-creation-signs"), "Qur'an").status).toBe("rejected");
    for (const { id, prompt, promptAr } of some) {
      for (const words of [prompt, promptAr].flatMap(printedWords)) {
        const verdict = validateAnswer(withOthers(id), words);
        expect(verdict.status === "accepted" && verdict.method, `${id}: "${words}"`).not.toBe("close");
      }
    }
  });

  it("leaves out a name that is only the singular or another spelling of an answer", () => {
    expect(validateAnswer(withOthers("prophets-ibrahim-story"), "the angel").status).toBe("accepted");
    for (const [id, names] of others) expect(names.filter((n) => n.length < 4), id).toEqual([]);
  });
});

describe("English words that sound alike", () => {
  it("keeps son from sun and sheep from ship", () => {
    expect(validateAnswer(getQuestion("prophets-ibrahim-story")!, "his son")).toMatchObject({ status: "accepted", answer: { text: "Isma'il (Ishmael), his son" } });
    expect(validateAnswer(getQuestion("prophets-ibrahim-story")!, "the sun")).toMatchObject({ status: "accepted", answer: { text: "The sun" } });
    expect(validateAnswer(getQuestion("quran-animals")!, "ship").status).toBe("rejected");
  });
});
