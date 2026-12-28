import { describe, expect, it } from "vitest";
import { getQuestion } from "./questions";
import { validateAnswer } from "./validation";

/** The answer a player's text counts for, with its level. */
function given(questionId: string, input: string) {
  const result = validateAnswer(getQuestion(questionId)!, input);
  return result.status === "accepted" ? `${result.answer.text} ${result.answer.level}` : null;
}

// The owners' calls of 28 December 2026 on questions that were too general.
describe("questions with a clear edge", () => {
  it("counts a kunya as a nickname, the best known at level 1", () => {
    expect(given("sahabah-titles", "Abu Hurayrah")).toBe("Abu Hurayrah 1");
    expect(given("sahabah-titles", "Abu Bakr")).toBe("Abu Bakr 1");
  });

  it("asks for the Prophet's servants, not his scribes, envoys or freedmen", () => {
    expect(given("sahabah-served-the-prophet", "Anas ibn Malik")).toBe("Anas ibn Malik 1");
    for (const other of ["Zayd ibn Thabit", "Dihyah al-Kalbi", "Zayd ibn Harithah", "Shuqran"]) {
      expect(given("sahabah-served-the-prophet", other), other).toBeNull();
      expect(given("prophets-scribes-staff", other), other).not.toBeNull();
    }
  });

  it("keeps books written after 1800 out of the questions with that limit", () => {
    for (const id of ["scholars-classic-books", "books-spirituality"]) {
      for (const late of ["Al-Raheeq al-Makhtum", "Fiqh al-Sunnah", "Radd al-Muhtar", "Fada'il-e-A'mal", "Fath al-Majid", "Al-Bahr al-Madid"]) {
        expect(given(id, late), `${id}: ${late}`).toBeNull();
      }
      // 1225 AH is 1810: an author who died later than that has to have been checked by hand.
      const years = getQuestion(id)!.answers.map((a) => [a.text, Number(/\(d\. (?:c\. )?(\d+)\)/.exec(a.note ?? "")?.[1] ?? 0)] as const);
      expect(years.filter(([, year]) => year > 1225)).toEqual([]);
    }
  });

  it("takes hadith books on character as books on spirituality", () => {
    expect(given("books-spirituality", "Riyad al-Salihin")).toBe("Riyad al-Salihin 1");
    expect(given("books-spirituality", "Al-Adab al-Mufrad")).toBe("Al-Adab al-Mufrad 2");
  });

  it("takes either half of a pair of terms shared with usul al-fiqh", () => {
    expect(given("quran-ulum-terms", "Muqayyad")).toBe("Mutlaq and muqayyad 4");
  });

  it("takes a scholar who taught in the region he is asked about", () => {
    expect(given("scholars-persia-central-asia", "Ibn Abi Dawud")).toBe("Ibn Abi Dawud 4");
    expect(given("scholars-subcontinent", "Abu Turab al-Zahiri")).toBe("Abu Turab al-Zahiri 5");
  });

  it("scores a more specific version of a sin as the sin itself", () => {
    for (const input of ["zina with your sister", "Zina with your aunt", "adultery with a neighbour", "incest"]) {
      expect(given("fiqh-haram-things", input), input).toBe("Adultery 1");
    }
    // Acts with a ruling of their own stay their own answers.
    expect(given("fiqh-haram-things", "Marrying a mahram")).toBe("Marrying a mahram 4");
    expect(given("fiqh-haram-things", "Marrying one's sister")).toBe("Marrying a mahram 4");
    expect(getQuestion("fiqh-haram-things")!.note).toMatch(/more specific version.*same_as_listed/);
  });

  it("takes a scholar known for a poem as an answer to the poets question, and says what a poem is", () => {
    expect(given("arabic-poets", "Ibn Abi Dawood")).toBe("Ibn Abi Dawud 4");
    expect(getQuestion("arabic-poets")!.prompt).toContain("a poem is");
    expect(given("arabic-poets", "al-Sayyab")).toBe("Badr Shakir al-Sayyab 4");
  });
});
