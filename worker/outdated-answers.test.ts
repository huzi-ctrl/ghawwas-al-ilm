import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { testDatabase } from "./test/sqlite-d1";

const sql = readFileSync(new URL("./migrations/0011_reject_outdated_answers.sql", import.meta.url), "utf8");

it("rejects only the listed answers, and only while they stand as the checker accepted them", () => {
  const db = testDatabase();
  const add = db.raw.prepare(
    "INSERT INTO archive_answers (id, question_id, input, status, reason, reason_ur, created_at, updated_at) VALUES (?, ?, 'x', ?, 'Accepted.', 'اردو', '2026-12-20', '2026-12-20')"
  );
  add.run(3022, "scholars-muhaddithun", "ai_accepted");
  add.run(1943, "scholars-muhaddithun", "verified"); // a reviewer has decided since
  add.run(1620, "another-question", "ai_accepted"); // the same number in another database
  add.run(5000, "scholars-muhaddithun", "ai_accepted");
  db.raw.exec(sql);

  const rows = db.raw.prepare("SELECT id, status, reason, reason_ur FROM archive_answers ORDER BY id").all() as Record<string, unknown>[];
  expect(rows.map((r) => [r.id, r.status])).toEqual([[1620, "ai_accepted"], [1943, "verified"], [3022, "reviewer_rejected"], [5000, "ai_accepted"]]);
  expect(rows[2].reason).toMatch(/not famous for collecting/);
  expect(rows[2].reason_ur).toBeNull();
  expect((sql.match(/id IN \(([^)]*)\)/g) ?? []).join().match(/\d+/g)).toHaveLength(20);
});
