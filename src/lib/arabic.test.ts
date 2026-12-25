import { describe, expect, it } from "vitest";
import { cleanArabicName, cleanArabicText } from "./arabic";

describe("Arabic names from the answer checker", () => {
  it("keeps a name written in Arabic script", () => {
    expect(cleanArabicName(" القعنبي ")).toBe("القعنبي");
    expect(cleanArabicName("كتاب الزهد للإمام أحمد")).toBe("كتاب الزهد للإمام أحمد");
    expect(cleanArabicName("شرح علل الترمذي (لابن رجب)")).toBe("شرح علل الترمذي (لابن رجب)");
    expect(cleanArabicName("ابن حجر، العسقلاني ٨٥٢")).toBe("ابن حجر، العسقلاني ٨٥٢");
  });
  it("drops a name with letters of another script or stray digits", () => {
    expect(cleanArabicName("كتاب الزهد ل0 ভবিষ্যতের احمد")).toBeNull();
    expect(cleanArabicName("شرح علل الت06 అలాగే")).toBeNull();
    expect(cleanArabicName("Ibn Hajar ابن حجر")).toBeNull();
  });
  it("drops an empty name or one with no Arabic letter", () => {
    expect(cleanArabicName(null)).toBeNull();
    expect(cleanArabicName("  ")).toBeNull();
    expect(cleanArabicName("()-.")).toBeNull();
  });
});

describe("cleanArabicText", () => {
  it("keeps an explanation in Arabic, with Hijri years and names in Latin letters", () => {
    expect(cleanArabicText(" توفي سنة 463 هـ. ")).toBe("توفي سنة 463 هـ.");
    expect(cleanArabicText("كلمة safari من العربية.")).toBe("كلمة safari من العربية.");
  });

  it("drops one with letters of another script, or with no Arabic", () => {
    expect(cleanArabicText("كتاب ভবিষ্যতের احمد")).toBeNull();
    expect(cleanArabicText("Died in 463 AH.")).toBeNull();
    expect(cleanArabicText("")).toBeNull();
    expect(cleanArabicText(null)).toBeNull();
  });
});
