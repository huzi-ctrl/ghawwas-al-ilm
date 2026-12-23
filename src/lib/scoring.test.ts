import { describe, expect, it } from "vitest";
import { GRADE_ORDER, GRADE_POINTS, INCLUDED_ANSWER_MIN_LEVEL, METRES_PER_POINT, STAGE_STARTS } from "@/config/rules";
import { INCLUDED_MIN_LEVEL, LEGACY_TIER_LEVEL, PROVISIONAL_SHARES } from "../../scripts/bank/format.mjs";
import { gradeFromSaved, gradePoints, GRADES, LEGACY_TIER_GRADE } from "./grades";
import { answerRarity, gradeForLevel, LEVELS, questionRarity, rarityOf, type Level } from "./rarity";
import { calculateDepth, calculateTotal, formatAverage, MAX_DEPTH, MAX_SCORE, scholarlyRank } from "./scoring";
import { ALL_PEARLS, EMPTY_SHELL, nextPearl, pearlFor, pearlMinPoints, stageFor, stageProgress, STAGE_PEARLS, STAGES, stagesEntered } from "./sea";
import { TITLES } from "./titles";

describe("the six answer grades", () => {
  it("are named exactly, from the most common answer to the rarest, starting with Layman", () => {
    expect(GRADES.map((g) => TITLES[g].label)).toEqual(["Layman", "Student of Knowledge", "Scholar", "Mufti", "Grand Mufti", "Shaykh al-Islam"]);
    expect(GRADES.map((g) => TITLES[g].ar)).toEqual(["العامّي", "طالب العلم", "العالم", "المفتي", "المفتي العام", "شيخ الإسلام"]);
  });

  it("are worth 5, 10, 25, 50, 75 and 100 points, each more than the last", () => {
    expect(GRADES.map(gradePoints)).toEqual([5, 10, 25, 50, 75, 100]);
    expect(GRADE_ORDER).toEqual(GRADES);
    GRADES.slice(1).forEach((g, i) => expect(GRADE_POINTS[g]).toBeGreaterThan(GRADE_POINTS[GRADES[i]]));
  });

  it("read the old six rarity tiers of saved dives as grades, as the content build reads retired questions", () => {
    expect(Object.keys(LEGACY_TIER_GRADE)).toHaveLength(6);
    expect(gradeFromSaved("plankton")).toBe("talib");
    expect(gradeFromSaved("schooler")).toBe("alim");
    expect(gradeFromSaved("oneInAKrillion")).toBe("shaykhAlIslam");
    expect(gradeFromSaved("mufti")).toBe("mufti");
    expect(gradeFromSaved("layman")).toBe("layman");
    expect(gradeFromSaved("nonsense")).toBeNull();
    for (const [tier, level] of Object.entries(LEGACY_TIER_LEVEL)) expect(gradeForLevel(level as Level)).toBe(LEGACY_TIER_GRADE[tier]);
  });
});

describe("rarity: a fixed judgement", () => {
  it("gives level N the Nth grade, for every level from 1 to 6", () => {
    expect(LEVELS).toEqual([1, 2, 3, 4, 5, 6]);
    expect(LEVELS.map(gradeForLevel)).toEqual([...GRADES]);
    for (const level of LEVELS) expect(rarityOf({ level })).toEqual({ grade: GRADES[level - 1], points: gradePoints(GRADES[level - 1]) });
  });

  it("depends on the answer alone: the same answer always has the same grade, in any list", () => {
    const a = { id: "a", level: 4 as Level };
    const alone = questionRarity({ answers: [a] as never }).get("a");
    const crowded = questionRarity({ answers: [{ id: "x", level: 1 }, a, { id: "y", level: 6 }] as never }).get("a");
    expect(alone).toEqual(crowded);
    expect(alone!.grade).toBe("mufti");
  });

  it("treats an unknown answer as the rarest", () => {
    expect(answerRarity({ answers: [{ id: "a", level: 1 }] as never }, "missing").grade).toBe("shaykhAlIslam");
  });

  it("uses the same rules in the content build and the game", () => {
    expect(INCLUDED_MIN_LEVEL).toBe(INCLUDED_ANSWER_MIN_LEVEL);
    expect(PROVISIONAL_SHARES).toHaveLength(6);
    expect(PROVISIONAL_SHARES.reduce((x: number, y: number) => x + y, 0)).toBeCloseTo(1);
  });
});

describe("points, depth and the scholarly rank", () => {
  it("caps a seven-question dive at 700 points and 7,000 m", () => {
    expect(MAX_SCORE).toBe(700);
    expect(MAX_DEPTH).toBe(7000);
    expect(calculateTotal(Array(7).fill(100))).toBe(700);
    expect(calculateDepth(MAX_SCORE)).toBe(7000);
  });

  it("sinks further for rarer answers: 50 m for the most common, 1,000 m for the rarest", () => {
    expect(METRES_PER_POINT).toBe(10);
    expect(GRADES.map((g) => calculateDepth(gradePoints(g)))).toEqual([50, 100, 250, 500, 750, 1000]);
  });

  it.each([
    [["layman"], "layman", 1],
    [["layman", "talib"], "talib", 1.5],
    [["layman", "layman", "talib"], "layman", 4 / 3],
    [["mufti", "mufti", "muftiAmm", "shaykhAlIslam", "alim"], "mufti", 4.4],
    [["mufti", "muftiAmm"], "muftiAmm", 4.5],
    [["shaykhAlIslam", "shaykhAlIslam"], "shaykhAlIslam", 6],
  ] as const)("averages grades %j to the title %s", (grades, rank, average) => {
    const r = scholarlyRank(grades);
    expect(r.rank).toBe(rank);
    expect(r.average).toBeCloseTo(average, 10);
    expect(r.counted).toBe(grades.length);
  });

  it("leaves answers that did not score out of the scholarly rank", () => {
    // One Shaykh al-Islam answer and six misses: a Shaykh al-Islam average from one answer.
    expect(scholarlyRank(["shaykhAlIslam", null, null, null, null, null, null])).toEqual({ rank: "shaykhAlIslam", average: 6, counted: 1 });
    expect(scholarlyRank([null, undefined])).toEqual({ rank: null, average: null, counted: 0 });
  });

  it("ranks by how rare the answers were, not by how many points they made", () => {
    // Seven Layman answers (35 points) and one Layman answer (5 points) rank the same.
    expect(scholarlyRank(Array(7).fill("layman")).rank).toBe("layman");
    expect(scholarlyRank(["layman"]).rank).toBe("layman");
  });

  it("shows the average to one decimal place", () => {
    expect(formatAverage(4)).toBe("4.0");
    expect(formatAverage(23 / 6)).toBe("3.8");
    expect(formatAverage(4 / 3)).toBe("1.3");
  });
});

describe("depth stages and pearls", () => {
  it("has six stages in order, starting at the surface", () => {
    expect(STAGES.map((s) => s.id)).toEqual(["shallows", "banks", "reefs", "deep", "darkness", "shoreless"]);
    expect(STAGES.map((s) => s.from)).toEqual(Object.values(STAGE_STARTS));
    STAGES.slice(1).forEach((s, i) => expect(s.from).toBeGreaterThan(STAGES[i].from));
    STAGES.forEach((s) => expect(s.nameAr).toMatch(/[؀-ۿ]/));
  });

  it("changes stage exactly at each stage's start", () => {
    expect(stageFor(0).id).toBe("shallows");
    expect(stageFor(599).id).toBe("shallows");
    expect(stageFor(600).id).toBe("banks");
    expect(stageFor(1499).id).toBe("banks");
    expect(stageFor(1500).id).toBe("reefs");
    expect(stageFor(2499).id).toBe("reefs");
    expect(stageFor(2500).id).toBe("deep");
    expect(stageFor(3249).id).toBe("deep");
    expect(stageFor(3250).id).toBe("darkness");
    expect(stageFor(4249).id).toBe("darkness");
    expect(stageFor(4250).id).toBe("darkness");
    expect(stageFor(5999).id).toBe("darkness");
    expect(stageFor(6000).id).toBe("shoreless");
    expect(stageFor(MAX_DEPTH).id).toBe("shoreless");
  });

  it("reports progress towards the next stage", () => {
    expect(stageProgress(1050)).toMatchObject({ into: 450, span: 900, fraction: 0.5 });
    expect(stageProgress(1050).next?.id).toBe("reefs");
    expect(stageProgress(6500)).toMatchObject({ next: null, span: null, fraction: 1 });
    expect(stagesEntered(500, 1600).map((s) => s.id)).toEqual(["banks", "reefs"]);
    expect(stagesEntered(600, 1400)).toEqual([]);
  });

  it("gives one pearl per dive, decided by the total score", () => {
    const at = (points: number) => pearlFor(calculateDepth(points), points).id;
    expect(pearlFor(0, 0)).toBe(EMPTY_SHELL);
    expect([5, 59, 60, 149, 150, 249, 250, 324, 325, 599, 600, 700].map(at)).toEqual([
      "majhulah", "majhulah", "badlah", "badlah", "qulwah", "qulwah", "jiwan", "jiwan", "danah", "danah", "durrah", "durrah",
    ]);
    expect(STAGES.map(pearlMinPoints)).toEqual([0, 60, 150, 250, 325, 600]);
    expect(pearlMinPoints(STAGES.find((s) => s.id === "deep")!)).toBe(250);
    expect(pearlMinPoints(STAGES.find((s) => s.id === "darkness")!)).toBe(325);
  });

  it("says how many points the next pearl needs", () => {
    expect(nextPearl(0)).toMatchObject({ pearl: { id: "majhulah" }, needed: 1 });
    expect(nextPearl(20)).toMatchObject({ pearl: { id: "badlah" }, needed: 40 });
    expect(nextPearl(310)).toMatchObject({ pearl: { id: "danah" }, needed: 15 });
    expect(nextPearl(599)).toMatchObject({ pearl: { id: "durrah" }, needed: 1 });
    expect(nextPearl(600)).toBeNull();
  });

  it("keeps the rarest pearl for the deepest stage, and labels it as fictional", () => {
    const legendary = ALL_PEARLS.filter((p) => !p.real);
    expect(legendary.map((p) => p.id)).toEqual(["durrah"]);
    expect(STAGE_PEARLS.shoreless.description).toMatch(/made up for this game/);
    expect(STAGE_PEARLS.shoreless.rarity).toBe("Legendary");
    ALL_PEARLS.forEach((p) => expect(p.source.length).toBeGreaterThan(10));
    expect(new Set(ALL_PEARLS.map((p) => p.id)).size).toBe(ALL_PEARLS.length);
  });

  it("needs exactly 6000 m and 600 points for the legendary pearl", () => {
    expect(pearlFor(4249, 424).id).not.toBe("durrah");
    expect(pearlFor(4250, 425).id).not.toBe("durrah");
    expect(pearlFor(5999, 599).id).not.toBe("durrah");
    expect(pearlFor(6000, 600).id).toBe("durrah");
    expect(pearlFor(calculateDepth(599), 599).id).toBe("danah");
    expect(pearlFor(calculateDepth(600), 600).id).toBe("durrah");
  });
});
