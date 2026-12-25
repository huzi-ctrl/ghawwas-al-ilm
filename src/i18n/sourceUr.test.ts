import { describe, expect, it } from "vitest";
import { QUESTION_BANK } from "@/lib/questions";
import { sourceUr } from "./sourceUr";

describe("sources in Urdu", () => {
  it("writes verses, surahs and hadith numbers in Urdu", () => {
    const cases = {
      "Qur'an 2:255": "قرآن 2:255",
      "Qur'an 18:94; 21:96": "قرآن 18:94؛ 21:96",
      "Al-Nahl 16:69; Al 'Imran 3:14-17": "قرآن 16:69؛ قرآن 3:14-17",
      "Surah 112": "سورت 112",
      "Sahih al-Bukhari 1; Sahih Muslim 1907.": "صحیح بخاری 1؛ صحیح مسلم 1907",
      "Al-Bukhari 2736 and Muslim 2677": "صحیح بخاری 2736؛ صحیح مسلم 2677",
      "Abu Dawud 3508": "سنن ابی داؤد 3508",
      "Jami' at-Tirmidhi 2516": "جامع ترمذی 2516",
    };
    for (const [source, urdu] of Object.entries(cases)) expect(sourceUr(source), source).toEqual({ before: urdu, names: "", after: "" });
  });

  it("keeps books, authors and addresses as they are written, so they can be found", () => {
    expect(sourceUr("Check in: Ibn Hajar, al-Isabah")).toEqual({ before: "ان میں دیکھیں:", names: "Ibn Hajar, al-Isabah", after: "" });
    expect(sourceUr("Hajji Khalifah, Kashf al-Zunun. Years are the authors' death years AH.")).toEqual({
      before: "",
      names: "Hajji Khalifah, Kashf al-Zunun.",
      after: "سال مصنفین کی وفات کے ہجری سال ہیں۔",
    });
    expect(sourceUr("sunnah.com/bukhari/2").names).toBe("sunnah.com/bukhari/2");
    expect(sourceUr("Qur'an 9:30; Check in: Ibn Kathir on 9:30").names).toBe("Qur'an 9:30; Check in: Ibn Kathir on 9:30");
    // A verse with words beside it is left whole.
    expect(sourceUr("Qur'an 5:45 (\"a tooth for a tooth\")").names).toBe("Qur'an 5:45 (\"a tooth for a tooth\")");
  });

  it("loses no number from any source in the bank", () => {
    const numbers = (text: string) => (text.match(/\d+/g) ?? []).join(" ");
    for (const source of new Set(QUESTION_BANK.questions.flatMap((q) => q.answers.map((a) => a.source ?? "")))) {
      const { before, names, after } = sourceUr(source);
      expect(numbers(`${before} ${names} ${after}`), source).toBe(numbers(source));
    }
  });
});
