import { describe, expect, it } from "vitest";
import { DIGITS, PALETTE, SPRITES } from "./sprites";

describe("pixel art", () => {
  it("draws every sprite as a rectangle of known colours", () => {
    for (const [name, map] of Object.entries(SPRITES)) {
      expect(new Set(map.map((row) => row.length)).size, name).toBe(1);
      for (const ch of map.join("")) if (ch !== ".") expect(PALETTE[ch], `${name}: "${ch}"`).toBeDefined();
    }
  });

  it("has all ten digits on the same 6×8 grid", () => {
    expect(Object.keys(DIGITS).sort()).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    for (const [digit, rows] of Object.entries(DIGITS)) {
      expect(rows, digit).toHaveLength(8);
      for (const row of rows) expect(row, digit).toMatch(/^[#.]{6}$/);
    }
  });
});
