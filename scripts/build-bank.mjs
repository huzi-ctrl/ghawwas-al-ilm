// Builds src/data/questions.json from the content files in content/.
//   npm run bank          build it
//   npm run bank -- --check   fail if the JSON is out of date (for CI)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readBank, serializeBank } from "./bank/format.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const content = join(root, "content");
const out = join(root, "src/data/questions.json");

const { bank, errors, unjudged } = readBank(
  (f) => readFileSync(join(content, f), "utf8"),
  (f) => JSON.parse(readFileSync(join(content, f), "utf8"))
);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const text = serializeBank(bank);
if (process.argv.includes("--check")) {
  if (readFileSync(out, "utf8") !== text) {
    console.error("src/data/questions.json is out of date: run npm run bank");
    process.exit(1);
  }
  console.log("questions.json is up to date");
} else {
  writeFileSync(out, text);
}

const active = bank.questions.filter((q) => !q.retired);
const answers = active.reduce((n, q) => n + q.answers.length, 0);
const flagged = active.reduce((n, q) => n + q.answers.filter((a) => a.review).length, 0);
const under = active.filter((q) => q.answers.length < 30);
console.log(
  `${active.length} questions (${bank.questions.length - active.length} retired), ${answers} answers, ` +
    `${(answers / active.length).toFixed(1)} per question, ${flagged} flagged for review, ${under.length} under 30`
);
if (unjudged.length) console.log(`${unjudged.length} questions still have provisional levels (no "level:" lines): ${unjudged.join(", ")}`);

// Level 6 (Shaykh al-Islam) should be the thinnest level of a question. Advisory: warn when it is
// the largest level, or at least 30% of the answers.
const heavy = active.filter((q) => {
  if (q.answers.length < 30) return false;
  const counts = [1, 2, 3, 4, 5, 6].map((l) => q.answers.filter((a) => a.level === l).length);
  return counts[5] >= 0.3 * q.answers.length || counts[5] > Math.max(...counts.slice(0, 5));
});
if (heavy.length) {
  console.log(`Warning: level 6 is too large (the largest level, or 30% or more) in ${heavy.length} question(s):`);
  for (const q of heavy) {
    const n = q.answers.filter((a) => a.level === 6).length;
    console.log(`  ${q.id}: ${n} of ${q.answers.length} answers`);
  }
}
