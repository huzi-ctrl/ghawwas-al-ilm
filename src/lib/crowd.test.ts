import { describe, expect, it } from "vitest";
import { columnsOf, compareWithCrowd, deeperThanPercent, MIN_REAL_PLAYS, MISS_RATE, placeAmong, realDistribution, simulatedDistribution } from "./crowd";
import { getQuestion, type Question } from "./questions";

const questions = ["prophets-named-in-quran", "quran-surahs", "fiqh-madhhabs", "history-ghazawat", "sahabah-ten-promised", "arabic-letters", "geography-quran-places"].map(
  (id) => getQuestion(id) as Question
);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("the estimated spread of a dive's scores", () => {
  it("is a probability distribution over the totals the game can give", () => {
    const dist = simulatedDistribution(questions);
    expect(dist).toHaveLength(141);
    expect(sum(dist)).toBeCloseTo(1, 9);
    expect(dist[0]).toBeCloseTo(MISS_RATE ** 7, 9); // every question missed
  });

  it("puts most divers in the shallows: a perfect dive beats nearly everyone", () => {
    const dist = simulatedDistribution(questions);
    expect(deeperThanPercent(dist, 700)).toBe(100);
    expect(deeperThanPercent(dist, 0)).toBe(0);
    const median = dist.findIndex((_, i) => sum(dist.slice(0, i + 1)) >= 0.5) * 5;
    expect(median).toBeGreaterThan(40);
    expect(median).toBeLessThan(250);
  });

  it("is the same every time for the same questions", () => {
    expect(simulatedDistribution(questions)).toEqual(simulatedDistribution([...questions]));
  });
});

describe("comparing with everyone", () => {
  it("uses the estimate until enough divers have finished, then the real scores", () => {
    const few = { plays: 3, histogram: [[100, 3]] as [number, number][] };
    expect(compareWithCrowd(questions, 150, few)).toMatchObject({ basis: "estimated", plays: 3 });
    const many = { plays: MIN_REAL_PLAYS, histogram: [[100, MIN_REAL_PLAYS / 2], [200, MIN_REAL_PLAYS / 2]] as [number, number][] };
    const c = compareWithCrowd(questions, 150, many);
    expect(c.basis).toBe("real");
    expect(c.percent).toBe(50); // half of them finished shallower than 150
    expect(compareWithCrowd(questions, 150, null).basis).toBe("estimated");
  });

  it("counts only divers strictly shallower, so a tie is not 'deeper'", () => {
    expect(deeperThanPercent(realDistribution([[100, 1], [200, 1]]), 100)).toBe(0);
    expect(deeperThanPercent(realDistribution([[100, 1], [200, 1]]), 105)).toBe(50);
  });

  it("draws the chart with its tallest bar at 1", () => {
    const cols = columnsOf(simulatedDistribution(questions), 35);
    expect(cols).toHaveLength(35);
    expect(Math.max(...cols)).toBe(1);
  });
});

describe("your place among everyone", () => {
  const h: [number, number][] = [[100, 4], [200, 3], [300, 1]];
  it("counts who scored more; a tie shares the place", () => {
    expect(placeAmong(h, 300)).toEqual({ place: 1, of: 8 });
    expect(placeAmong(h, 200)).toEqual({ place: 2, of: 8 });
    expect(placeAmong(h, 100)).toEqual({ place: 5, of: 8 });
  });
  it("adds you to the count when your own dive is not among them yet", () => {
    expect(placeAmong(h, 250)).toEqual({ place: 2, of: 9 });
    expect(placeAmong([], 50)).toEqual({ place: 1, of: 1 });
  });
});
