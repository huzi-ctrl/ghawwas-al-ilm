import { describe, expect, it } from "vitest";
import { reasonInArabic, reasonInUrdu } from "./reasons";

describe("reasons shown to players who chose Arabic", () => {
  it("uses the checker's own Arabic explanation", () => {
    expect(reasonInArabic("Al-Qa'nabi was a student of Malik.", "القعنبي من تلاميذ الإمام مالك.", "accepted")).toBe("القعنبي من تلاميذ الإمام مالك.");
    // A name may stay in Latin letters.
    expect(reasonInArabic("x", "هذا من كتاب Sahih al-Bukhari.", "rejected")).toBe("هذا من كتاب Sahih al-Bukhari.");
  });
  it("ignores an Arabic explanation with another script's letters in it", () => {
    expect(reasonInArabic("Not a correct answer to this question.", "ليست ভবিষ্যতের صحيحة", "rejected")).toBe("ليست إجابة صحيحة لهذا السؤال.");
  });
  it("translates the game's fixed messages", () => {
    expect(reasonInArabic("The answer checker could not be reached: saved for a reviewer instead.", null, "pending")).toBe("تعذّر الوصول إلى أداة الفحص، فحُفظت لمراجِع.");
    expect(reasonInArabic("Another way of writing Warsh.", null, "accepted")).toBe("طريقة أخرى لكتابة Warsh.");
    expect(reasonInArabic("That is not an answer.", null, "nearMiss")).toBe("هذه ليست إجابة.");
  });
  it("falls back to a general Arabic line, never English", () => {
    expect(reasonInArabic("Imam al-Shafi'i was a jurist, not a reciter.", null, "rejected")).toBe("ليست إجابة صحيحة لهذا السؤال.");
    expect(reasonInArabic("Ibn 'Arabi the Sufi was not a Maliki jurist.", null, "nearMiss")).toBe("قريبة، لكنها ليست إجابة هذا السؤال.");
    expect(reasonInArabic("Some older checker note.", null, "accepted")).toBeNull();
  });
  it("says nothing when a pending reason only repeats the notice", () => {
    expect(reasonInArabic("Saved for a reviewer to check.", null, "pending")).toBeNull();
    expect(reasonInArabic(null, null, "rejected")).toBeNull();
  });
});

describe("reasons shown to players who chose Urdu", () => {
  it("uses the checker's own Urdu explanation, unless another script's letters are in it", () => {
    expect(reasonInUrdu("Al-Qa'nabi was a student of Malik.", "قعنبی امام مالک کے شاگرد تھے۔", "accepted")).toBe("قعنبی امام مالک کے شاگرد تھے۔");
    expect(reasonInUrdu("Not a correct answer to this question.", "یہ ভবিষ্যতের درست نہیں", "rejected")).toBe(reasonInUrdu("Not a correct answer to this question.", null, "rejected"));
  });
  it("translates the game's fixed messages, and otherwise gives a general Urdu line, never English", () => {
    for (const [reason, kind] of [
      ["The answer checker could not be reached: saved for a reviewer instead.", "pending"],
      ["Imam al-Shafi'i was a jurist, not a reciter.", "rejected"],
      ["Ibn 'Arabi the Sufi was not a Maliki jurist.", "nearMiss"],
    ] as const) {
      const text = reasonInUrdu(reason, null, kind);
      expect(text, reason).toMatch(/\p{Script=Arabic}/u);
      expect(text, reason).not.toMatch(/[A-Za-z]/);
    }
    expect(reasonInUrdu("Another way of writing Warsh.", null, "accepted")).toContain("Warsh");
    expect(reasonInUrdu("Some older checker note.", null, "accepted")).toBeNull();
    expect(reasonInUrdu("Saved for a reviewer to check.", null, "pending")).toBeNull();
  });
  it("has the Urdu of every fixed message that has Arabic", () => {
    // Same reasons, same kinds: whatever Arabic says, Urdu says too.
    for (const reason of ["That is not an answer.", "Not a correct answer to this question.", "Could not be confirmed: saved for a reviewer.", "A reviewer decided this is not a correct answer."]) {
      for (const kind of ["rejected", "nearMiss", "pending"] as const) {
        expect(reasonInUrdu(reason, null, kind) === null, `${reason} (${kind})`).toBe(reasonInArabic(reason, null, kind) === null);
      }
    }
  });
});
