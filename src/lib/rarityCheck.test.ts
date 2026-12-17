import { describe, expect, it } from "vitest";
import { expectedLevels, findMismatches, placeAmong, titleMatches } from "./rarityCheck";

const items = [
  { id: "a", level: 1, views: 90_000 },
  { id: "b", level: 1, views: 50_000 },
  { id: "c", level: 3, views: 40_000 },
  { id: "d", level: 5, views: 120_000 }, // famous, but graded rare
  { id: "e", level: 6, views: 30 },
  { id: "f", level: 4, views: null }, // no article: left out
];

describe("rarity check", () => {
  it("keeps the question's own mix of levels, ordered by views", () => {
    const expected = expectedLevels(items);
    expect([...expected.values()].sort()).toEqual([1, 1, 3, 5, 6]);
    expect(expected.get("d")).toBe(1);
    expect(expected.get("e")).toBe(6);
    expect(expected.has("f")).toBe(false);
  });

  it("flags answers two or more levels from their views, worst first", () => {
    const flagged = findMismatches(items);
    expect(flagged[0]).toMatchObject({ id: "d", level: 5, suggested: 1, rank: 0 });
    expect(flagged.map((m) => m.id)).not.toContain("f");
    expect(findMismatches(items, 5).map((m) => m.id)).toEqual([]);
  });

  it("places an accepted answer among the listed ones by views", () => {
    expect(placeAmong(45_000, items)).toBe(1);
    expect(placeAmong(25, items)).toBe(6);
    expect(placeAmong(null, items)).toBeNull();
    expect(placeAmong(10, [{ id: "x", level: 2, views: null }])).toBeNull();
  });

  it("only trusts an article whose title shares a real word with the answer", () => {
    expect(titleMatches("Ibn Kathir", ["Tafsir Ibn Kathir"])).toBe(true);
    expect(titleMatches("Amr ibn al-As", ["'Amr ibn al-'As"])).toBe(true);
    expect(titleMatches("Safar (month)", ["Safar"])).toBe(true);
    expect(titleMatches("Ibn Battuta", ["Ibn Kathir"])).toBe(false);
    // Found in the first run: searches that landed on a different article.
    expect(titleMatches("Amina bint Wahb", ["Tafsir Ibn Wahb"])).toBe(false);
    expect(titleMatches("Abdul Qadir Gilani", ["Fath al-Qadir"])).toBe(false);
    expect(titleMatches("Quran", ["Ahkam al-Qur'an of Ibn al-'Arabi"])).toBe(false);
    expect(titleMatches("Amr ibn Hisham", ["Mu'adh ibn 'Amr ibn al-Jamuh"])).toBe(false);
    // An alias may be what names the article.
    expect(titleMatches("Tafsir al-Tabari", ["Jami' al-Bayan", "Tafsir al-Tabari"])).toBe(true);
  });
});
