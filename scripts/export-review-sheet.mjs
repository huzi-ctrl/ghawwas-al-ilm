// Exports every question, accepted answer and near-miss to a CSV for human reviewers
// (opens in Excel or Google Sheets with Arabic intact): review/questions-review.csv
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bank = JSON.parse(readFileSync(join(root, "src/data/questions.json"), "utf8"));
// Each answer's familiarity level, judged once and fixed: 1 is an answer almost anyone could give,
// 6 one only specialists would know. Level N is the Nth grade (src/config/rules.ts).
const grade = { 1: "Layman (5)", 2: "Student of Knowledge (10)", 3: "Scholar (25)", 4: "Mufti (50)", 5: "Grand Mufti (75)", 6: "Shaykh al-Islam (100)" };

const header = [
  "question_id", "category", "prompt", "question_status", "kind", "answer_id", "answer", "arabic",
  "familiarity_level", "grade", "aliases", "keywords", "source", "note", "reviewer", "decision", "comments",
];
// Keyword groups: "partner | shirk | idol" means any of these words; "black+stone" needs both.
const keywords = (item) => (item.keywords ?? []).map((g) => g.join("+")).join(" | ");
const rows = [header];
for (const q of bank.questions) {
  if (q.retired) continue;
  for (const a of q.answers) {
    rows.push([q.id, q.category, q.prompt, q.status, a.from ? `answer (borrowed from ${a.from})` : a.review ? "answer (flagged)" : "answer", a.id, a.text, a.textAr ?? "", a.level, grade[a.level],
      a.aliases.join(" | "), keywords(a), a.source ?? "", a.note ?? "", "", "", ""]);
  }
  for (const n of q.nearMisses) {
    rows.push([q.id, q.category, q.prompt, q.status, "near-miss (not accepted)", "", n.text, "", "", "",
      n.aliases.join(" | "), keywords(n), "", n.note, "", "", ""]);
  }
}

const cell = (v) => {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
mkdirSync(join(root, "review"), { recursive: true });
writeFileSync(join(root, "review/questions-review.csv"), csv);
console.log(`review/questions-review.csv: ${rows.length - 1} rows from ${bank.questions.length} questions`);
