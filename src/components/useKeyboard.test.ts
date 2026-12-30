import { describe, expect, it } from "vitest";
import { buttonsScroll, settledScroll } from "./useKeyboard";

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

describe("buttonsScroll", () => {
  it("leaves the page at its top when the buttons are in view", () => {
    expect(buttonsScroll(200, 500, 553)).toBe(0);
  });

  it("goes down only as far as the buttons need", () => {
    expect(buttonsScroll(200, 600, 553)).toBe(55);
  });

  it("never pushes the start of a long answer off the top", () => {
    expect(buttonsScroll(200, 1_200, 553)).toBe(192);
  });
});
