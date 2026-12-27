import { describe, expect, it } from "vitest";
import { testDatabase } from "./test/sqlite-d1";
import { buildMime, formatSummary, gatherSummary } from "./summary";

describe("the owners' daily summary", () => {
  it("counts the day's plays, checks and new answers, lists the day's accepted answers and what waits for review", async () => {
    const db = testDatabase();
    const now = new Date("2026-12-17T20:00:00Z");
    db.raw.exec(`
      INSERT INTO dive_scores (dive, points, plays) VALUES (4, 145, 3), (4, 200, 2), (3, 100, 9);
      INSERT INTO checker_usage (day, calls) VALUES ('2026-12-17', 12);
      INSERT INTO archive_answers (question_id, input, status, flagged, created_at, updated_at, canonical, level, flag_reason) VALUES
        ('q', 'a', 'ai_accepted', 0, '2026-12-17T10:00:00Z', '2026-12-17T10:00:00Z', 'Answer A', 5, 'Worth a look: no web source'),
        ('q', 'b', 'ai_rejected', 0, '2026-12-17T11:00:00Z', '2026-12-17T11:00:00Z', NULL, NULL, NULL),
        ('q', 'c', 'pending', 0, '2026-12-16T11:00:00Z', '2026-12-16T11:00:00Z', NULL, NULL, NULL);
      INSERT INTO day_counts (day, event, days, first, n) VALUES
        ('2026-12-17', 'visit', 1, 1, 10), ('2026-12-17', 'play', 1, 1, 4), ('2026-12-17', 'play', 2, 0, 3), ('2026-12-16', 'visit', 1, 1, 6), ('2026-12-16', 'play', 1, 1, 5);
      INSERT INTO play_returns (day, since, days, n) VALUES ('2026-12-16', 'last', 1, 1), ('2026-12-17', 'last', 1, 2);
      INSERT INTO dive_counts (dive, event, n) VALUES (3, 'start', 8), (3, 'finish', 6), (-3, 'start', 2), (-3, 'finish', 1), (4, 'start', 7);
      INSERT INTO groups (code, name, created_at) VALUES ('AAAAAAAA', 'Family', '2026-12-17');
    `);
    const s = await gatherSummary(db, now, 4);
    expect(s).toEqual({
      day: "2026-12-17",
      dive: 4,
      plays: 5,
      easyPlays: 0,
      checks: 12,
      newAnswers: { accepted: 1, rejected: 1, pending: 0 },
      waiting: { pending: 1 },
      acceptedToday: [{ question: "q", answer: "Answer A", level: 5, note: "Worth a look: no web source" }],
      acceptedCount: 1,
      groups: { total: 1, activeToday: 0 },
      people: {
        today: { day: "2026-12-17", visitors: 10, players: 7, returning: 3 },
        yesterday: { day: "2026-12-16", visitors: 6, players: 5, returning: 0 },
        totals: { since: "2026-12-16", visitors: 16, players: 9, days2: 3, days3: 0, days7: 0 },
      },
      yesterdayDive: { dive: 3, day: "2026-12-16", started: 8, finished: 6, easyStarted: 2, easyFinished: 1 },
      // Yesterday's new players still have today to come back.
      comeBack: { day1: { of: 0, back: 0 }, day3: { of: 0, back: 0 }, day7: { of: 0, back: 0 }, within7: { of: 0, back: 0 } },
    });
    const { subject, text } = formatSummary({ ...s, comeBack: { ...s.comeBack, day1: { of: 5, back: 2 } } });
    expect(subject).toBe("Ghawwas al-Ilm, Dive #4: 5 divers, 1 to review");
    expect(text).toContain("https://ghawwas-al-ilm.co.uk/review/");
    expect(text).toContain("- q: Answer A (level 5). Worth a look: no web source");
    expect(text).toContain("Today so far: 10 visited, 7 played (3 of them had played on an earlier day)");
    expect(text).toContain("New players: 2 of 5 came back the next day\n");
    expect(text).toContain("Yesterday's daily dive: 8 began, 6 finished; easy mode: 2 began, 1 finished");
    expect(text).toContain("nothing about any player.");
  });

  it("lists every accepted answer in exactly one evening's email, however late it was accepted", async () => {
    const db = testDatabase();
    db.raw.exec(`
      INSERT INTO archive_answers (question_id, input, status, created_at, updated_at, canonical) VALUES
        ('q', 'a', 'ai_accepted', '2026-12-17T19:59:59.000Z', '2026-12-17T19:59:59.000Z', 'Before'),
        ('q', 'b', 'ai_accepted', '2026-12-17T20:00:05.000Z', '2026-12-17T20:00:05.000Z', 'During'),
        ('q', 'c', 'ai_accepted', '2026-12-17T23:30:00.000Z', '2026-12-17T23:30:00.000Z', 'Late'),
        ('q', 'd', 'ai_accepted', '2026-12-15T10:00:00.000Z', '2026-12-18T09:17:00.000Z', 'Rechecked');
    `);
    const listed = async (at: string) => (await gatherSummary(db, new Date(at), 4)).acceptedToday.map((a) => a.answer);
    // The trigger never fires on the exact second.
    expect(await listed("2026-12-17T20:00:09Z")).toEqual(["Before"]);
    expect(await listed("2026-12-18T20:00:41Z")).toEqual(["During", "Late", "Rechecked"]);
    expect(await listed("2026-12-19T20:00:02Z")).toEqual([]);
  });

  it("writes a plain-text email with CRLF line ends and an encoded non-ASCII subject", () => {
    const mime = buildMime("summary@ghawwas-al-ilm.co.uk", "owner@example.com", "Dive #4 ✨", "one\ntwo", new Date("2026-12-17T20:00:00Z"), "abc");
    expect(mime).toContain("From: Ghawwas al-Ilm <summary@ghawwas-al-ilm.co.uk>\r\nTo: owner@example.com\r\n");
    expect(mime).toMatch(/Subject: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=/);
    expect(mime).toContain("Message-ID: <abc@ghawwas-al-ilm.co.uk>");
    expect(mime.endsWith("\r\n\r\none\r\ntwo")).toBe(true);
  });
});
