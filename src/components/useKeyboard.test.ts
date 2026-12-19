import { describe, expect, it } from "vitest";
import { settledScroll } from "./useKeyboard";

describe("settledScroll", () => {
  it("puts the top of the dive at the top of what can be seen when it all fits", () => {
    // Dive from 0 to 260 px, 300 px visible above the keyboard.
    expect(settledScroll(0, 260, 300)).toBe(0);
    expect(settledScroll(40, 300, 300)).toBe(40);
  });

  it("keeps the answer buttons just above the keyboard when the dive is too tall to fit", () => {
    expect(settledScroll(0, 400, 300)).toBe(108);
  });

  it("never scrolls above the page", () => {
    expect(settledScroll(-20, 100, 300)).toBe(0);
  });
});
