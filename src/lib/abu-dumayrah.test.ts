import { describe, expect, it } from "vitest";
import { getQuestion } from "./questions";
import { validateAnswer } from "./validation";

/** The answer a player's text counts for, with its level. */
function given(questionId: string, input: string) {
  const result = validateAnswer(getQuestion(questionId)!, input);
  return result.status === "accepted" ? `${result.answer.text} ${result.answer.level}` : null;
}

// An owner's call of 1 January 2027.
describe("Abu Dumayrah", () => {
  it("knows the Prophet's freedman as Abu Dumayrah, not Abu Damrah", () => {
    for (const id of ["sahabah-kunyas", "sahabah-titles", "sahabah-freed"]) {
      for (const input of ["Abu Dumayrah", "Abu Dumayra", "Abu Dumairah", "أبو ضميرة", "ابو ضمیرہ"]) expect(given(id, input), `${id}: ${input}`).toBe("Abu Dumayrah 6");
      for (const input of ["Abu Damrah", "Abu Damra"]) expect(given(id, input), `${id}: ${input}`).toBeNull();
    }
    // Here the answer checker is not asked, and the player is told the right name.
    for (const input of ["Abu Damrah", "أبو ضمرة", "ابو ضمرہ"]) {
      expect(validateAnswer(getQuestion("sahabah-freed")!, input), input).toMatchObject({ status: "rejected", nearMiss: { text: "Abu Damrah" } });
    }
  });
});
