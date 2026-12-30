// Adds the answers reviewers verified on the review page to the content files, so they become
// part of the curated list (and keep counting if the answer archive is ever lost), and moves
// listed answers to the levels reviewers chose there.
//
//   node scripts/merge-reviewed.mjs reviewed-answers-2026-12-20.json            add them
//   node scripts/merge-reviewed.mjs reviewed-answers-2026-12-20.json --dry-run  only say what would change
//
// The file is the one "Download reviewed answers" saves. Each verified answer is added to its
// question at the rarity its reviewer gave it, with its spellings, reason and first source; an
// answer the question already has under any spelling is skipped. Its Urdu name, if it has one, goes
// into content/urdu/. A level is changed only if the answer still has the level it had when the
// reviewer chose; otherwise the choice is listed and left out. A level counts in the game, today's
// dive included, as soon as it is deployed: the questions of today's and tomorrow's dives are
// listed as a warning. Then run `npm run bank` and `npm run schedule`.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { applyJudgement } from "./bank/judge.mjs";
import { readBank } from "./bank/format.mjs";
import { addUrduAnswers } from "./bank/urdu.mjs";

/** One field of a content line: no "|" (the field separator) and no line breaks. */
function field(value) {
  return String(value ?? "")
    .replace(/[|\r\n]+/g, " / ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The "add" lines (`level | text | Arabic | aliases | note | source`) for each question in an export,
 * and in `urdu` the Urdu name to go with a line, for the answers that have one.
 */
export function judgementsFromExport(exported) {
  const out = {};
  for (const [qid, q] of Object.entries(exported?.questions ?? {})) {
    const urdu = {};
    const add = (q.entries ?? []).map((e) => {
      const level = Number.isInteger(e.level) && e.level >= 1 && e.level <= 6 ? e.level : 5;
      const aliases = (e.aliases ?? []).map((a) => field(a).replace(/;/g, ",")).filter(Boolean).join("; ");
      const source = e.sources?.[0] ? `${field(e.sources[0].title)} (${field(e.sources[0].url)})` : "";
      // Never the reviewer's name or sign-in address: the content files are public. Who verified
      // what stays in the database.
      const note = field(e.reviewedBy ? `${e.reason ?? ""} Verified by a reviewer.` : e.reason);
      const line = [level, field(e.text), field(e.textAr), aliases, note, source].join(" | ");
      if (e.textUr) urdu[line] = field(e.textUr).replace(/;/g, "،");
      return line;
    });
    if (add.length) out[qid] = { add, urdu };
  }
  return out;
}

/**
 * The question's text with an answer it borrows through its `include:` line put at `level` there
 * (`include: books-hanafi @nur-al-idah=1`). Its level in the question it comes from stays.
 */
export function setIncludedLevel(text, qid, from, answerId, level) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim() === `=== ${qid}`);
  const at = lines.findIndex((l, i) => i > start && l.startsWith("include:"));
  const end = lines.findIndex((l, i) => i > start && l.trim() === "answers:");
  if (start < 0 || at < 0 || at > end) throw new Error(`${qid}: no include line`);
  let found = false;
  const parts = lines[at].slice("include:".length).split(",").map((part) => {
    const words = part.trim().split(/\s+/);
    if (words[0].split("=")[0] !== from) return part.trim();
    found = true;
    return [...words.filter((w) => !w.startsWith(`@${answerId}=`)), `@${answerId}=${level}`].join(" ");
  });
  if (!found) throw new Error(`${qid}: does not include ${from}`);
  lines[at] = `include: ${parts.join(", ")}`;
  return lines.join("\n");
}

/**
 * Sorts the levels chosen for one question (`{answerId, level, from}`) against the bank as it is:
 * `set` for its own answers, `included` for those it borrows, `stale` for choices made when the
 * answer had another level or that name no answer. Ones the bank has already are left out.
 */
export function levelsToApply(question, levels) {
  const out = { set: {}, included: [], stale: [] };
  for (const c of levels ?? []) {
    const answer = question?.answers.find((a) => a.id === c.answerId);
    if (!answer) out.stale.push(`${c.answerId}: not on the list any more`);
    else if (answer.level === c.level) continue;
    else if (answer.level !== c.from) out.stale.push(`${c.answerId}: chosen as ${c.level} when it was ${c.from}, but it is ${answer.level} now`);
    else if (answer.from) out.included.push({ from: answer.from, answerId: answer.id, level: c.level });
    else out.set[answer.id] = c.level;
  }
  return out;
}

/** The questions in the daily dives, easy ones too, of `now` (UK date) and the day after. Dive 1 was 14 December 2026. */
export function divesNear(schedule, now) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
  const index = Math.round((Date.parse(day) - Date.parse("2026-12-14")) / 86_400_000);
  return [schedule.dives, schedule.easy ?? []].flatMap((dives) => [dives[index] ?? [], dives[index + 1] ?? []]).flat();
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
  const exported = JSON.parse(readFileSync(file, "utf8"));
  const judgements = judgementsFromExport(exported);

  // Levels first: they were chosen for the list as it is, before new answers join it.
  const read = (name) => readFileSync(join(content, name), "utf8");
  const { bank } = readBank(read, (name) => JSON.parse(read(name)));
  const schedule = JSON.parse(readFileSync(join(content, "../src/data/daily-schedule.json"), "utf8"));
  const soon = new Set(divesNear(schedule, new Date()));
  let moved = 0;
  for (const [qid, q] of Object.entries(exported.questions ?? {})) {
    if (!q.levels?.length) continue;
    const { set, included, stale } = levelsToApply(bank.questions.find((b) => b.id === qid && !b.retired), q.levels);
    for (const s of stale) console.warn(`${qid}: level not changed, ${s}`);
    const count = Object.keys(set).length + included.length;
    if (!count) continue;
    moved += count;
    console.log(`${qid}: ${count} level(s) changed`);
    if (soon.has(qid)) console.warn(`${qid}: WARNING, in today's or tomorrow's daily dive: deploy after it`);
    if (dryRun) continue;
    const path = join(content, files.find((f) => `\n${read(f)}`.includes(`\n=== ${qid}\n`)));
    let text = readFileSync(path, "utf8");
    if (Object.keys(set).length) text = applyJudgement(text, qid, { set }).text;
    for (const c of included) text = setIncludedLevel(text, qid, c.from, c.answerId, c.level);
    writeFileSync(path, text);
  }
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
    if (dryRun || !r.added) continue;
    writeFileSync(path, r.text);
    const urduPath = join(content, "urdu", name);
    const names = Object.fromEntries(Object.entries(judgement.urdu).flatMap(([line, urdu]) => (r.ids[line] ? [[r.ids[line], urdu]] : [])));
    if (existsSync(urduPath)) writeFileSync(urduPath, addUrduAnswers(readFileSync(urduPath, "utf8"), qid, names));
  }
  console.log(dryRun ? `Dry run: ${added} answer(s) would be added and ${moved} level(s) changed.` : `${added} answer(s) added, ${moved} level(s) changed. Now run: npm run bank, then npm run schedule`);
}
