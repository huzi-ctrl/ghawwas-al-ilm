import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEPTH_MARKERS, DIVE_TIPS } from "../data/tips";
import type { RoundResult } from "../lib/game";
import { CATEGORIES } from "../lib/questions";
import { ALL_PEARLS, STAGES } from "../lib/sea";
import { GRADE_STYLE } from "../lib/labels";
import { shareText } from "../lib/share";
import { TITLES } from "../lib/titles";
import { arCount, ar, en, MESSAGES } from "./messages";
import { LANGUAGES } from "./names";
import { MARKERS_AR, TIPS_AR } from "./tipsAr";
import { MARKERS_UR, TIPS_UR } from "./tipsUr";
import { ur } from "./ur";

/** Every string reachable in a dictionary: plain strings, nested records, and what functions return for sample arguments. */
function leaves(value: unknown, path: string, out: [string, unknown][]) {
  if (typeof value === "function") {
    const result = (value as (...a: unknown[]) => unknown)(3, 7, 2, true);
    leaves(result, `${path}()`, out);
  } else if (value && typeof value === "object" && !("$$typeof" in value)) {
    for (const [k, v] of Object.entries(value)) leaves(v, `${path}.${k}`, out);
  } else {
    out.push([path, value]);
  }
}

/** Every piece of text in one language. */
function texts(messages: typeof en): [string, string][] {
  const out: [string, unknown][] = [];
  leaves(messages, messages.lang, out);
  return out.filter((entry): entry is [string, string] => typeof entry[1] === "string");
}

describe.each([ar, ur])("interface text ($lang)", (t) => {
  it("has the same keys as in English", () => {
    expect(Object.keys(t).sort()).toEqual(Object.keys(en).sort());
    for (const key of ["titles", "gradeDescriptions", "stageLines", "pearlRarity", "pearlDescriptions", "achievements", "backupErrors", "room"] as const) {
      expect(Object.keys(t[key]).sort(), key).toEqual(Object.keys(en[key]).sort());
    }
    expect(Object.keys(t.room.errors).sort()).toEqual(Object.keys(en.room.errors).sort());
  });

  it("leaves no text empty", () => {
    for (const [path, v] of texts(t)) expect(v.trim().length, path).toBeGreaterThan(0);
  });

  it("is written in its own script (no English sentences left in)", () => {
    for (const [path, v] of texts(t)) {
      if (/^\w+\.(lang|dir|locale)$/.test(path)) continue;
      // Latin letters are allowed only for names written in English on purpose (the game's name, UTC,
      // species, company names, a browser setting) and for a code to type.
      const latin = v.replace(/Ghawwas al-Ilm|UTC|Pinctada radiata|Pinctada margaritifera|Nafi'|Google|Cloudflare|Global Privacy Control|^ABCD$/g, "").match(/[A-Za-z]{3,}/g);
      expect(latin, path).toBeNull();
    }
  });
});

describe("interface text", () => {
  it("spells Urdu with Urdu's own letters, not the Arabic ones that look like them", () => {
    const urdu = [...texts(ur), ...Object.entries(TIPS_UR), ...Object.values(MARKERS_UR).flatMap((m) => [["marker", m.label], ["marker", m.text]] as [string, string][])];
    for (const named of [...STAGES, ...ALL_PEARLS, ...CATEGORIES]) urdu.push([named.id, named.nameUr]);
    // A quoted verse (﴿…﴾) stays in Arabic.
    for (const [path, v] of urdu) expect(v.replace(/﴿.*?﴾/g, "").match(/[يىكةه]/g), `${path}: ${v}`).toBeNull();
  });

  it("offers every language there is, each by its own name", () => {
    expect(LANGUAGES.map((l) => l.id).sort()).toEqual(Object.keys(MESSAGES).sort());
    expect(LANGUAGES.map((l) => l.name)).toEqual(["English", "العربية", "اردو"]);
    for (const { id } of LANGUAGES) expect(MESSAGES[id].lang).toBe(id);
  });

  it("has Arabic and Urdu for every stage line, diver's-log line, depth marker and category", () => {
    for (const s of STAGES) expect(ar.stageLines[s.id] && ur.stageLines[s.id], s.id).toBeTruthy();
    for (const tip of DIVE_TIPS) expect(TIPS_AR[tip.id] && TIPS_UR[tip.id], tip.id).toBeTruthy();
    for (const m of DEPTH_MARKERS) expect(MARKERS_AR[m.metres] && MARKERS_UR[m.metres], String(m.metres)).toBeTruthy();
    for (const c of CATEGORIES) expect(c.nameAr && c.nameUr, c.id).toBeTruthy();
  });

  it("keeps the English word for word: stage lines, pearls, grades and titles", () => {
    for (const s of STAGES) expect(en.stageLines[s.id]).toBe(s.line);
    for (const p of ALL_PEARLS) {
      expect(en.pearlDescriptions[p.id]).toBe(p.description);
      expect(en.pearlRarity[p.id]).toBe(p.rarity);
    }
    for (const [id, style] of Object.entries(GRADE_STYLE)) expect(en.gradeDescriptions[id as keyof typeof GRADE_STYLE]).toBe(style.description);
    for (const [id, title] of Object.entries(TITLES)) {
      expect(en.titles[id as keyof typeof TITLES]).toBe(title.label);
      expect(ar.titles[id as keyof typeof TITLES]).toBe(title.ar);
      expect(ur.titles[id as keyof typeof TITLES]).toBe(title.ur);
    }
  });

  it("shares a result in the player's language", () => {
    const results = [{ grade: "shaykhAlIslam", points: 100, outcome: "accepted" }] as RoundResult[];
    const shared = (lang: "en" | "ar" | "ur") => shareText({ mode: "daily", diveNumber: 3, results }, MESSAGES[lang]);
    expect(shared("ur")).toContain("غوطہ نمبر 3");
    expect(shared("ur")).toContain("میں نے 1,000 میٹر گہرا غوطہ لگایا: 700 میں سے 100 پوائنٹ۔");
    expect(shared("ur")).toContain("شیخ الاسلام");
    expect(shared("ar")).toContain("شيخ الإسلام");
    expect(shared("en")).toContain("Shaykh al-Islam");
  });

  it("words the English help exactly as the game has always said it (one sample of each sheet)", () => {
    expect(en.rule4(3)).toContain("Each question takes 3 tries that aren’t accepted, whether wrong or checked; the last one ends the question.");
    expect(en.about2("noSearch")).toContain("judges it from what it knows. It accepts an answer only when it is sure, and its verdict stands");
    expect(en.privacyChecker("Google's Gemini", false, true)).toBe(
      "To check such an answer, the site sends the question and your answer, and nothing about you, to an AI service (Google's Gemini). Google may keep what it is sent and use it to improve its products, so do not type anything personal as an answer."
    );
  });

  it("gives a near miss's note in the player's language, or a general line and the English note without one", () => {
    const shown = (lang: "en" | "ar" | "ur", noteAr?: string | null, noteUr?: string | null) => renderToStaticMarkup(MESSAGES[lang].nearMissNote("Not in the Qur'an.", noteAr, noteUr)).replace(/<[^>]+>/g, "").replace("&#x27;", "'");
    const [noteAr, noteUr] = ["ليس في القرآن.", "قرآن میں نہیں۔"];
    expect(shown("en", noteAr, noteUr)).toBe("Not in the Qur'an.");
    expect(shown("ar", noteAr, noteUr)).toBe(noteAr);
    expect(shown("ur", noteAr, noteUr)).toBe(noteUr);
    expect(shown("ar", null, noteUr)).toBe("قريبة، لكنها ليست إجابة هذا السؤال. Not in the Qur'an.");
    expect(shown("ur", noteAr, null)).toBe("قریب ہے، مگر اس سوال کا جواب نہیں۔ Not in the Qur'an.");
  });

  it("counts in Arabic with the right noun forms", () => {
    const f = (n: number) => arCount(n, "غوصة واحدة", "غوصتان", "غوصات", "غوصة");
    expect(f(1)).toBe("غوصة واحدة");
    expect(f(2)).toBe("غوصتان");
    expect(f(3)).toBe("3 غوصات");
    expect(f(10)).toBe("10 غوصات");
    expect(f(11)).toBe("11 غوصة");
    expect(f(100)).toBe("100 غوصة");
    expect(f(103)).toBe("103 غوصات");
  });
});
