import { describe, expect, it } from "vitest";
import { canChallenge, challengeHash, challengeLink, parseChallenge } from "./challenge";
import { QUESTIONS } from "./questions";

const askable = new Set(QUESTIONS.map((q) => q.id));
const isAskable = (id: string) => askable.has(id);
const ids = QUESTIONS.slice(0, 7).map((q) => q.id);

describe("challenge links", () => {
  it("round-trips a dive's questions and score through the address", () => {
    const hash = challengeHash(ids, 350);
    expect(parseChallenge(hash, isAskable)).toEqual({ questionIds: ids, points: 350 });
    expect(challengeLink("https://ghawwas.test", "/", ids, 350)).toBe(`https://ghawwas.test/${hash}`);
  });

  it("ignores other fragments and refuses broken or doctored links", () => {
    expect(parseChallenge("", isAskable)).toBeNull();
    expect(parseChallenge("#dive", isAskable)).toBeNull();
    expect(parseChallenge("#challenge=", isAskable)).toBeNull();
    expect(parseChallenge("#challenge=no-such-question&score=5", isAskable)).toBeNull();
    expect(parseChallenge(`#challenge=${ids[0]}.${ids[0]}&score=5`, isAskable)).toBeNull();
    expect(parseChallenge(`#challenge=${[...ids, QUESTIONS[8].id].join(".")}&score=5`, isAskable)).toBeNull();
    expect(parseChallenge(`#challenge=${ids[0]}.<script>&score=5`, isAskable)).toBeNull();
  });

  it("keeps the questions when the score is missing or impossible", () => {
    expect(parseChallenge(`#challenge=${ids.join(".")}`, isAskable)?.points).toBeNull();
    expect(parseChallenge(`#challenge=${ids.join(".")}&score=9999`, isAskable)?.points).toBeNull();
    expect(parseChallenge(`#challenge=${ids.join(".")}&score=12.5`, isAskable)?.points).toBeNull();
  });

  it("never turns today's daily dive into a challenge", () => {
    expect(canChallenge({ mode: "practice", diveNumber: null }, 5)).toBe(true);
    expect(canChallenge({ mode: "daily", diveNumber: 4 }, 5)).toBe(true);
    expect(canChallenge({ mode: "daily", diveNumber: 5 }, 5)).toBe(false);
  });
});
