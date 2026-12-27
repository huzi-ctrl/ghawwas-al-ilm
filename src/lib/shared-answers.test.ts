import { describe, expect, it } from "vitest";
import { getQuestion, QUESTIONS } from "./questions";
import { validateAnswer } from "./validation";

/** The answer a typed name gets in a question, or null when it is not accepted. */
function got(id: string, typed: string): string | null {
  const result = validateAnswer(getQuestion(id)!, typed);
  return result.status === "accepted" ? result.answer.text : null;
}

describe("the same answer in different questions", () => {
  // The name players type, and the person every question that lists them should credit.
  const famous: [string, string][] = [
    ["Abu Bakr", "Abu Bakr al-Siddiq"], ["أبو بكر", "Abu Bakr al-Siddiq"],
    ["عمر", "'Umar ibn al-Khattab"], ["عمر بن الخطاب", "'Umar ibn al-Khattab"],
    ["عثمان", "'Uthman ibn 'Affan"], ["عثمان بن عفان", "'Uthman ibn 'Affan"],
    ["علي", "'Ali ibn Abi Talib"], ["علي بن أبي طالب", "'Ali ibn Abi Talib"],
    ["بلال", "Bilal ibn Rabah"], ["Bilal", "Bilal ibn Rabah"],
    ["ابن عباس", "'Abdullah ibn 'Abbas"], ["Ibn Abbas", "'Abdullah ibn 'Abbas"],
    ["ابن عمر", "'Abdullah ibn 'Umar"], ["ابن مسعود", "'Abdullah ibn Mas'ud"],
  ];

  it("credits a famous Companion by the short name wherever they are listed", () => {
    for (const [typed, text] of famous) {
      const listed = QUESTIONS.filter((q) => q.category === "sahabah" && q.answers.some((a) => a.text === text));
      expect(listed.length, text).toBeGreaterThan(0);
      for (const q of listed) expect(got(q.id, typed), `${q.id}: "${typed}"`).toBe(text);
    }
  });

  it("asks the same level for a book every student of the school starts from", () => {
    for (const book of ["muwatta", "mukhtasar-khalil", "al-risalah-of-ibn-abi-zayd"]) {
      for (const id of ["books-maliki", "books-fiqh"]) {
        const answer = getQuestion(id)!.answers.find((a) => a.id.includes(book));
        expect(answer?.level, `${id}: ${book}`).toBe(1);
      }
    }
  });
});
