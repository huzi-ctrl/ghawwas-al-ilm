import { describe, expect, it } from "vitest";
import { testDatabase } from "./test/sqlite-d1";
import { buildMime, formatSummary, gatherSummary } from "./summary";

describe("the owners' daily summary", () => {
  it("counts the day's plays, checks, new answers and what waits for review", async () => {
    const db = testDatabase();
    const now = new Date("2026-12-17T20:00:00Z");
    db.raw.exec(`
      INSERT INTO dive_scores (dive, points, plays) VALUES (4, 145, 3), (4, 200, 2), (3, 100, 9);
      INSERT INTO checker_usage (day, calls) VALUES ('2026-12-17', 12);
      INSERT INTO archive_answers (question_id, input, status, flagged, created_at, updated_at) VALUES
        ('q', 'a', 'ai_accepted', 1, '2026-12-17T10:00:00Z', '2026-12-17T10:00:00Z'),
        ('q', 'b', 'ai_rejected', 0, '2026-12-17T11:00:00Z', '2026-12-17T11:00:00Z'),
        ('q', 'c', 'pending', 0, '2026-12-16T11:00:00Z', '2026-12-16T11:00:00Z');
      INSERT INTO groups (code, name, created_at) VALUES ('AAAAAAAA', 'Family', '2026-12-17');
    `);
    const s = await gatherSummary(db, now, 4);
    expect(s).toEqual({
      day: "2026-12-17",
      dive: 4,
      plays: 5,
      checks: 12,
      newAnswers: { accepted: 1, rejected: 1, pending: 0 },
      waiting: { pending: 1, flagged: 1 },
      groups: { total: 1, activeToday: 0 },
    });
    const { subject, text } = formatSummary(s);
    expect(subject).toBe("Ghawwas al-Ilm, Dive #4: 5 divers, 2 to review");
    expect(text).toContain("https://ghawwas-al-ilm.co.uk/review/");
    expect(text).toContain("Counts only: nothing about any player.");
  });

  it("writes a plain-text email with CRLF line ends and an encoded non-ASCII subject", () => {
    const mime = buildMime("summary@ghawwas-al-ilm.co.uk", "owner@example.com", "Dive #4 ✨", "one\ntwo", new Date("2026-12-17T20:00:00Z"), "abc");
    expect(mime).toContain("From: Ghawwas al-Ilm <summary@ghawwas-al-ilm.co.uk>\r\nTo: owner@example.com\r\n");
    expect(mime).toMatch(/Subject: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=/);
    expect(mime).toContain("Message-ID: <abc@ghawwas-al-ilm.co.uk>");
    expect(mime.endsWith("\r\n\r\none\r\ntwo")).toBe(true);
  });
});
