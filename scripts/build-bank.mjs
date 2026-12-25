// Builds src/data/questions.json from the content files in content/, and src/data/questions.ur.json
// (the Urdu, for players who choose it) from content/urdu/.
//   npm run bank          build them
//   npm run bank -- --check   fail if either JSON is out of date (for CI)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readBank, serializeBank } from "./bank/format.mjs";
import { buildUrdu, serializeUrdu } from "./bank/urdu.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const content = join(root, "content");
const out = join(root, "src/data/questions.json");
const outUrdu = join(root, "src/data/questions.ur.json");
const read = (f) => readFileSync(join(content, f), "utf8");

const { bank, errors, unjudged } = readBank(read, (f) => JSON.parse(read(f)));
const { urdu, errors: urduErrors, missing, unused } = errors.length ? { errors: [] } : buildUrdu(bank, read);
if (errors.length || urduErrors.length) {
  console.error([...errors, ...urduErrors].join("\n"));
  process.exit(1);
}

const files = [
  [out, serializeBank(bank)],
  [outUrdu, serializeUrdu(urdu)],
];
if (process.argv.includes("--check")) {
  const stale = files.filter(([path, text]) => !existsSync(path) || readFileSync(path, "utf8") !== text);
  if (stale.length) {
    for (const [path] of stale) console.error(`src/data/${basename(path)} is out of date: run npm run bank`);
    process.exit(1);
  }
  console.log("questions.json and questions.ur.json are up to date");
} else {
  for (const [path, text] of files) writeFileSync(path, text);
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

// Advisory: a near miss without an Arabic note shows a general line and its English note to players who chose Arabic.
const withoutArabic = active.flatMap((q) => q.nearMisses.filter((m) => !m.noteAr).map((m) => `${q.id}/${m.text}`));
if (withoutArabic.length) {
  console.log(`Near misses without an Arabic note yet (see content/README.md): ${withoutArabic.length}`);
  console.log(`  ${withoutArabic.slice(0, 12).join(", ")}${withoutArabic.length > 12 ? ", …" : ""}`);
}

// Advisory: a question, answer or near miss without Urdu shows in English and Arabic to players who chose Urdu.
const untranslated = [
  [missing.prompts, "questions"],
  [missing.answers, "answers"],
  [missing.notes, "notes on right answers"],
  [missing.near, "near misses"],
].filter(([items]) => items.length);
if (untranslated.length) {
  console.log(`Without Urdu yet (see content/README.md): ${untranslated.map(([items, name]) => `${items.length} ${name}`).join(", ")}`);
  for (const [items] of untranslated) console.log(`  ${items.slice(0, 12).join(", ")}${items.length > 12 ? ", …" : ""}`);
}
if (unused.length) console.log(`Urdu that is not used (content/urdu/):\n  ${unused.join("\n  ")}`);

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
