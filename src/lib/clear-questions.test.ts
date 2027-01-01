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
    for (const input of ["zina with your sister", "Zina with your aunt", "adultery with a neighbour", "incest", "Marrying a mahram", "Marrying one's sister"]) {
      expect(given("fiqh-haram-things", input), input).toBe("Adultery 1");
    }
    expect(getQuestion("fiqh-haram-things")!.note).toMatch(/more specific version or type.*same_as_listed/);
  });

  it("takes a scholar known for a poem as an answer to the poets question, and says what a poem is", () => {
    expect(given("arabic-poets", "Ibn Abi Dawood")).toBe("Ibn Abi Dawud 4");
    expect(getQuestion("arabic-poets")!.prompt).toContain("a poem is");
    expect(given("arabic-poets", "al-Sayyab")).toBe("Badr Shakir al-Sayyab 4");
  });

  it("folds a specific type of a sin into the sin, whichever sin it is", () => {
    const expected: Record<string, string> = {
      "Cheating in weights": "Cheating 1", "Hiding the defects of goods": "Cheating 1", "cheating in an exam": "Cheating 1",
      "Cursing parents": "Disrespecting parents 1", "Letting a cat starve": "Torturing animals 1",
      "stealing a car": "Stealing 1", "stealing from a shop": "Stealing 1", "drinking beer": "Alcohol 1", vodka: "Alcohol 1",
      "betting on football": "Gambling 1", "killing an innocent person": "Murder 1", "lying to your parents": "Lying 1",
      "cheating on your wife": "Adultery 1", "cheating on a test": "Cheating 1", "smoking weed": "Drugs 1", "eating bacon": "Pork 1",
      // These have a ruling of their own.
      "Selling alcohol": "Wine selling 1", "Killing yourself": "Suicide 1", "Stealing land": "Usurping land 1",
      "Stealing from orphans": "Consuming orphans' wealth 1", "Lying under oath": "False oath 1",
      "Marrying two sisters at once": "Marrying two sisters at once 3",
    };
    for (const [input, answer] of Object.entries(expected)) expect.soft(given("fiqh-haram-things", input), input).toBe(answer);
  });

  it("gives everyday answers about forbidden things the lowest level", () => {
    for (const input of ["Homosexual acts", "Homosexuality", "Gay sex", "Liwat", "Lying", "Backbiting", "Shirk", "Drugs", "Suicide",
      // Wrong by common ethics, and widely known rules.
      "Magic", "Non-halal meat", "Blood", "Pornography", "Fortune-telling", "Mocking religion", "Eating in Ramadan without excuse", "Showing off", "Extravagance",
      "Making statues", "Cross-dressing", "Seclusion with a non-mahram", "Selling alcohol", "Tattoos", "Abandoning prayer", "Plucking eyebrows", "Gold for men", "Silk for men", "Hoarding goods", "Breaking family ties", "Torturing animals", "Bribery", "Disrespecting parents", "Cheating", "Oppression", "Slander", "False testimony", "Consuming orphans' wealth", "Tale-bearing", "Arrogance", "Spying", "Highway robbery", "Betraying a trust", "Consuming others' wealth unjustly", "Breaking a promise as a habit", "False oath", "Envy", "Hatred between Muslims", "Mocking others", "Bad nicknames", "Usurping land", "Withholding a worker's wage"]) {
      expect.soft(given("fiqh-haram-things", input), input).toMatch(/ 1$/);
    }
  });

  it("keeps level 6 the smallest group of forbidden things", () => {
    const sizes = [1, 2, 3, 4, 5, 6].map((level) => getQuestion("fiqh-haram-things")!.answers.filter((a) => a.level === level).length);
    expect(sizes[5]).toBeLessThan(Math.min(...sizes.slice(0, 5)));
  });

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
