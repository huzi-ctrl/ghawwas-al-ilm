import { describe, expect, it } from "vitest";
import schedule from "../src/data/daily-schedule.json";
import { getQuestion } from "../src/lib/questions";
import { pastDive, scheduledDive, today } from "./daily";

const dives = (schedule as { dives: string[][] }).dives;

describe("today's dive, from the server's clock", () => {
  it("serves the frozen schedule for the day in London", () => {
    const t = today(new Date(Date.UTC(2026, 11, 15, 9)))!;
    expect(t).toMatchObject({ dive: 2, date: "2026-12-15", questionIds: dives[1], nextAt: "2026-12-16T00:00:00.000Z" });
  });

  it("never opens a dive early, whatever the player's clock says", () => {
    const now = new Date(Date.UTC(2026, 11, 15, 9));
    expect(pastDive(1, now)?.questionIds).toEqual(dives[0]);
    expect(pastDive(2, now)?.questionIds).toEqual(dives[1]);
    expect(pastDive(3, now)).toBeNull();
    expect(pastDive(0, now)).toBeNull();
    expect(pastDive(1.5, now)).toBeNull();
  });

  it("has no dive past the end of the schedule", () => {
    expect(scheduledDive(dives.length + 1)).toBeNull();
  });
});

describe("the frozen daily schedule", () => {
  it("covers more than a month, with seven questions from seven categories every day", () => {
    expect(dives.length).toBeGreaterThan(30);
    dives.forEach((ids, i) => {
      const questions = ids.map((id) => getQuestion(id));
      expect(questions.every((q) => q), `dive ${i + 1} has unknown questions`).toBe(true);
      expect(new Set(questions.map((q) => q!.category)).size, `dive ${i + 1}`).toBe(7);
    });
  });
});
