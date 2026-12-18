import { describe, expect, it } from "vitest";
import { DEPTH_MARKERS, DIVE_TIPS } from "../data/tips";
import { CATEGORIES } from "../lib/questions";
import { ALL_PEARLS, STAGES } from "../lib/sea";
import { GRADE_STYLE } from "../lib/labels";
import { TITLES } from "../lib/titles";
import { arCount, ar, en } from "./messages";
import { MARKERS_AR, TIPS_AR } from "./tipsAr";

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

describe("interface text", () => {
  it("has the same keys in Arabic as in English", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
    for (const key of ["titles", "gradeDescriptions", "stageLines", "pearlRarity", "pearlDescriptions", "achievements", "backupErrors"] as const) {
      expect(Object.keys(ar[key]).sort(), key).toEqual(Object.keys(en[key]).sort());
    }
  });

  it("leaves no Arabic text empty", () => {
    const out: [string, unknown][] = [];
    leaves(ar, "ar", out);
    for (const [path, v] of out) {
      if (typeof v === "string") expect(v.trim().length, path).toBeGreaterThan(0);
    }
  });

  it("writes the Arabic interface in Arabic (no English sentences left in)", () => {
    const out: [string, unknown][] = [];
    leaves(ar, "ar", out);
    for (const [path, v] of out) {
      if (typeof v !== "string" || ["ar.lang", "ar.dir", "ar.locale"].includes(path)) continue;
      // Latin letters are allowed only for names written in English on purpose (the game's name, UTC, species, company names).
      const latin = v.replace(/Ghawwas al-Ilm|UTC|Pinctada radiata|Pinctada margaritifera|Nafi'|Google|Cloudflare/g, "").match(/[A-Za-z]{3,}/g);
      expect(latin, path).toBeNull();
    }
  });

  it("has Arabic for every stage line, diver's-log line, depth marker and category", () => {
    for (const s of STAGES) expect(ar.stageLines[s.id]).toBeTruthy();
    for (const tip of DIVE_TIPS) expect(TIPS_AR[tip.id], tip.id).toBeTruthy();
    for (const m of DEPTH_MARKERS) expect(MARKERS_AR[m.metres], String(m.metres)).toBeTruthy();
    for (const c of CATEGORIES) expect(c.nameAr, c.id).toBeTruthy();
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
    }
  });

  it("words the English help exactly as the game has always said it (one sample of each sheet)", () => {
    expect(en.rule4(3)).toContain("Each question takes 3 tries that aren’t accepted, whether wrong or checked; the last one ends the question.");
    expect(en.about2("noSearch")).toContain("judges it from what it knows. It accepts an answer only when it is sure, and its verdict stands");
    expect(en.privacyChecker("Google's Gemini", false, true)).toBe(
      "To check such an answer, the site sends the question and your answer, and nothing about you, to an AI service (Google's Gemini). Google may keep what it is sent and use it to improve its products, so do not type anything personal as an answer."
    );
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
