import { describe, expect, it } from "vitest";
import { createLookalikes } from "./lookalikes";
import { getQuestion } from "./questions";

describe("lookalikes", () => {
  const alike = createLookalikes();
  const pair = (a: string, b: string) => alike(getQuestion(a)!, getQuestion(b)!);

  it("tells questions that nearly ask the same thing by their answers, either way round", () => {
    expect(pair("hadith-household", "hadith-objects")).toBe(true);
    expect(pair("quran-food", "quran-plants")).toBe(true);
    expect(pair("quran-plants", "quran-food")).toBe(true);
    expect(pair("books-hanafi", "books-fiqh")).toBe(true);
  });

  it("leaves questions that only share some answers", () => {
    expect(pair("quran-food", "hadith-food-drink")).toBe(false);
    expect(pair("scholars-hanafi", "scholars-shafii")).toBe(false);
  });

  it("does not count answers added from the archive", () => {
    const q = (id: string, names: string[], archive?: unknown) => ({ id, answers: names.map((text) => ({ text, archive })) });
    expect(alike(q("x", ["One", "Two"]), q("y", ["one", "two", "three"]))).toBe(true);
    expect(alike(q("z", ["One", "Two"], {}), q("y", ["one", "two", "three"]))).toBe(false);
  });
});
