// Exports every question, accepted answer and near-miss, with the Arabic and Urdu of each, to a CSV for
// human reviewers (opens in Excel or Google Sheets with Arabic and Urdu intact): review/questions-review.csv
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { withUrdu } from "./bank/urdu.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => JSON.parse(readFileSync(join(root, "src/data", file), "utf8"));
const questions = withUrdu(read("questions.json").questions, read("questions.ur.json"));
// Each answer's familiarity level, judged once and fixed: 1 is an answer almost anyone could give,
// 6 one only specialists would know. Level N is the Nth grade (src/config/rules.ts).
const grade = { 1: "Layman (5)", 2: "Student of Knowledge (10)", 3: "Scholar (25)", 4: "Mufti (50)", 5: "Grand Mufti (75)", 6: "Shaykh al-Islam (100)" };

const header = [
  "question_id", "category", "prompt", "prompt_urdu", "question_status", "kind", "answer_id", "answer", "arabic", "urdu",
  "familiarity_level", "grade", "aliases", "urdu_aliases", "keywords", "source", "note", "note_arabic", "note_urdu", "reviewer", "decision", "comments",
];
// Keyword groups: "partner | shirk | idol" means any of these words; "black+stone" needs both.
const keywords = (item) => (item.keywords ?? []).map((g) => g.join("+")).join(" | ");
const urduAliases = (item) => (item.aliasesUr ?? []).join(" | ");
const rows = [header];
for (const q of questions) {
  if (q.retired) continue;
  for (const a of q.answers) {
    rows.push([q.id, q.category, q.prompt, q.promptUr ?? "", q.status, a.from ? `answer (borrowed from ${a.from})` : a.review ? "answer (flagged)" : "answer", a.id, a.text, a.textAr ?? "", a.textUr ?? "",
      a.level, grade[a.level], a.aliases.join(" | "), urduAliases(a), keywords(a), a.source ?? "", a.note ?? "", "", a.noteUr ?? "", "", "", ""]);
  }
  for (const n of q.nearMisses) {
    rows.push([q.id, q.category, q.prompt, q.promptUr ?? "", q.status, "near-miss (not accepted)", "", n.text, "", n.textUr ?? "", "", "",
      n.aliases.join(" | "), urduAliases(n), keywords(n), "", n.note, n.noteAr ?? "", n.noteUr ?? "", "", "", ""]);
  }
}

const cell = (v) => {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
mkdirSync(join(root, "review"), { recursive: true });
writeFileSync(join(root, "review/questions-review.csv"), csv);
console.log(`review/questions-review.csv: ${rows.length - 1} rows from ${questions.length} questions`);
