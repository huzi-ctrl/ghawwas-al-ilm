import { describe, expect, it } from "vitest";
import { cleanArabicName } from "./arabic";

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
