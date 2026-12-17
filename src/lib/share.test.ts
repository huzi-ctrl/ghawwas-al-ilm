import { describe, expect, it } from "vitest";
import type { RoundResult } from "./game";
import { shareText } from "./share";

const round = (r: Partial<RoundResult>): RoundResult => ({
  questionId: "q",
  input: null,
  outcome: "accepted",
  answerId: "a",
  grade: "layman",
  points: 5,
  method: "exact",
  nearMiss: null,
  elapsedMs: 1000,
  ...r,
});

describe("the share line", () => {
  it("marks a signature answer with a sparkle and explains it once", () => {
    const text = shareText({ mode: "daily", diveNumber: 4, results: [round({}), round({ signature: true, grade: "mufti", points: 50 }), round({ outcome: "timeout", grade: null, points: 0 })] });
    expect(text).toContain("⚪ ✨ ✖️");
    expect(text).toContain("✨ = a signature answer");
    expect(shareText({ mode: "daily", diveNumber: 4, results: [round({})] })).not.toContain("signature");
  });
});
