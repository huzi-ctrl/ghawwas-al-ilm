// Adds the answers reviewers verified on the review page to the content files, so they become
// part of the curated list (and keep counting if the answer archive is ever lost).
//
//   node scripts/merge-reviewed.mjs reviewed-answers-2026-12-20.json            add them
//   node scripts/merge-reviewed.mjs reviewed-answers-2026-12-20.json --dry-run  only say what would change
//
// The file is the one "Download reviewed answers" saves. Each verified answer is added to its
// question at the rarity its reviewer gave it, with its spellings, reason and first source; an
// answer the question already has under any spelling is skipped. Then run `npm run bank`.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { applyJudgement } from "./bank/judge.mjs";

/** One field of a content line: no "|" (the field separator) and no line breaks. */
function field(value) {
  return String(value ?? "")
    .replace(/[|\r\n]+/g, " / ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The "add" lines (`level | text | Arabic | aliases | note | source`) for each question in an export. */
export function judgementsFromExport(exported) {
  const out = {};
  for (const [qid, q] of Object.entries(exported?.questions ?? {})) {
    const add = (q.entries ?? []).map((e) => {
      const level = Number.isInteger(e.level) && e.level >= 1 && e.level <= 6 ? e.level : 5;
      const aliases = (e.aliases ?? []).map((a) => field(a).replace(/;/g, ",")).filter(Boolean).join("; ");
      const source = e.sources?.[0] ? `${field(e.sources[0].title)} (${field(e.sources[0].url)})` : "";
      // Never the reviewer's name or sign-in address: the content files are public. Who verified
      // what stays in the database.
      const note = field(e.reviewedBy ? `${e.reason ?? ""} Verified by a reviewer.` : e.reason);
      return [level, field(e.text), field(e.textAr), aliases, note, source].join(" | ");
    });
    if (add.length) out[qid] = { add };
  }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith("merge-reviewed.mjs")) {
  const [file, ...flags] = process.argv.slice(2);
  if (!file) {
    console.error("Usage: node scripts/merge-reviewed.mjs <reviewed-answers.json> [--dry-run]");
    process.exit(1);
  }
  const dryRun = flags.includes("--dry-run");
  const content = join(dirname(fileURLToPath(import.meta.url)), "..", "content");
  const files = readdirSync(content).filter((f) => f.endsWith(".txt"));
  const judgements = judgementsFromExport(JSON.parse(readFileSync(file, "utf8")));
  let added = 0;
  for (const [qid, judgement] of Object.entries(judgements)) {
    const name = files.find((f) => `\n${readFileSync(join(content, f), "utf8")}`.includes(`\n=== ${qid}\n`));
    if (!name) {
      console.warn(`${qid}: no content file has this question (retired?): skipped`);
      continue;
    }
    const path = join(content, name);
    const r = applyJudgement(readFileSync(path, "utf8"), qid, judgement);
    added += r.added;
    console.log(`${qid}: ${r.added} added, ${r.skipped} already there`);
    if (!dryRun && r.added) writeFileSync(path, r.text);
  }
  console.log(dryRun ? `Dry run: ${added} answer(s) would be added.` : `${added} answer(s) added. Now run: npm run bank`);
}
