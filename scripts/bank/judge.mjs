// Applies rarity judgements (and new catalogue answers) to the content files.
//
//   node scripts/bank/judge.mjs <judgements.json>
//
// The JSON maps question ids to a judgement:
//   {
//     "books-hanafi": {
//       "cuts": [3, 9, 20, 32, 45],      // in the question's current answer order, where levels 2…6 begin
//       "set": { "al-asl": 4 },          // answers (by id or exact text) judged apart from their place in the order
//       "add": ["6 | Al-Nutaf fi al-Fatawa | النتف في الفتاوى | | By al-Sughdi (d. 461) | <source>"]
//     }
//   }
// "add" lines are `level | text | Arabic | aliases | note | source`; an added answer that is already
// in the question under any spelling is skipped (its existing level stands). The question's answers
// are rewritten as "level: N" sections, keeping each answer's line exactly as it was.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { slug } from "./format.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const content = join(root, "content");

/** Letters only, no diacritics, no article: the same answer written twice. */
export function plainKey(text) {
  return (text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ًͯ-ٰٟ]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/['’‘`ʿʾ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/(^|\s)(al|el|as|ash|at|ad|adh|ar|az|an)[- ]/g, "$1")
    .replace(/(^|\s)ال/g, "$1")
    .replace(/[^a-z0-9؀-ۿ]+/g, "");
}

function parseAnswerLine(line) {
  const fields = line.split("|").map((f) => f.trim());
  let first = fields[0].replace(/^\?\s*/, "");
  let id = null;
  if (first.startsWith("@")) {
    const sp = first.indexOf(" ");
    id = first.slice(1, sp);
    first = first.slice(sp + 1).trim();
  }
  return { id: id ?? slug(first), text: first, ar: fields[1] ?? "", aliases: (fields[2] ?? "").split(";").map((s) => s.trim()).filter(Boolean) };
}

const keysOf = (a) => [a.text, a.ar, ...a.aliases].map(plainKey).filter((k) => k.length > 1);

export function applyJudgement(text, qid, judgement) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim() === `=== ${qid}`);
  if (start < 0) throw new Error(`no question ${qid}`);
  let end = lines.findIndex((l, i) => i > start && l.trim().startsWith("==="));
  if (end < 0) end = lines.length;
  const answersAt = lines.findIndex((l, i) => i > start && i < end && l.trim() === "answers:");
  let nearAt = lines.findIndex((l, i) => i > answersAt && i < end && l.trim() === "near:");
  if (nearAt < 0) nearAt = end;
  // Existing answer lines, in order (comments and old level lines dropped).
  const existing = [];
  const levelOf = new Map();
  let current = null;
  for (let i = answersAt + 1; i < nearAt; i++) {
    const t = lines[i].trim();
    const m = /^level:\s*([1-6])$/.exec(t);
    if (m) {
      current = Number(m[1]);
      continue;
    }
    if (!t || t.startsWith("#")) continue;
    const parsed = parseAnswerLine(t);
    existing.push({ line: t, ...parsed, level: current });
  }
  const n = existing.length;
  const cuts = judgement.cuts;
  existing.forEach((a, i) => {
    let level = a.level;
    if (cuts) {
      level = 1;
      cuts.forEach((c, k) => {
        if (i >= c) level = k + 2;
      });
    }
    if (judgement.set && a.id in judgement.set) level = judgement.set[a.id];
    else if (judgement.set && a.text in judgement.set) level = judgement.set[a.text];
    if (!level) throw new Error(`${qid}: no level for ${a.id} (give cuts or set)`);
    levelOf.set(a.id, level);
  });
  for (const key of Object.keys(judgement.set ?? {})) {
    if (!existing.some((a) => a.id === key || a.text === key)) throw new Error(`${qid}: set names unknown answer ${key}`);
  }
  const taken = new Set(existing.flatMap(keysOf));
  const ids = new Set(existing.map((a) => a.id));
  const added = [];
  let skipped = 0;
  for (const raw of judgement.add ?? []) {
    const [lvl, ...rest] = raw.split("|");
    const level = Number(lvl.trim());
    if (!(level >= 1 && level <= 6)) throw new Error(`${qid}: bad level in "${raw}"`);
    const line = rest.map((f) => f.trim()).join(" | ").replace(/(\s\|\s)+$/, "");
    const parsed = parseAnswerLine(line);
    const keys = keysOf(parsed);
    if (keys.some((k) => taken.has(k))) {
      skipped++;
      continue;
    }
    let id = parsed.id;
    let finalLine = line;
    if (ids.has(id)) {
      // Same slug as another answer (two books with one title): give it its own id.
      let k = 2;
      while (ids.has(`${id}-${k}`)) k++;
      id = `${id}-${k}`;
      finalLine = `@${id} ${line}`;
    }
    keys.forEach((k) => taken.add(k));
    ids.add(id);
    added.push({ line: finalLine, id, level, raw });
  }
  const all = [...existing.map((a) => ({ line: a.line, id: a.id, level: levelOf.get(a.id) })), ...added];
  const out = [];
  for (let level = 1; level <= 6; level++) {
    const group = all.filter((a) => a.level === level);
    if (!group.length) continue;
    out.push(`level: ${level}`);
    out.push(...group.map((a) => a.line));
  }
  const next = [...lines.slice(0, answersAt + 1), ...out, ...lines.slice(nearAt)];
  // `ids` gives the id each "add" line's answer got, by the line.
  return { text: next.join("\n"), count: all.length, added: added.length, skipped, before: n, ids: Object.fromEntries(added.map((a) => [a.raw, a.id])) };
}

if (process.argv[1] && process.argv[1].endsWith("judge.mjs")) {
  const judgements = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const files = readdirSync(content).filter((f) => f.endsWith(".txt"));
  for (const [qid, judgement] of Object.entries(judgements)) {
    const file = files.find((f) => readFileSync(join(content, f), "utf8").includes(`\n=== ${qid}\n`) || readFileSync(join(content, f), "utf8").startsWith(`=== ${qid}\n`));
    if (!file) throw new Error(`no content file has ${qid}`);
    const path = join(content, file);
    const r = applyJudgement(readFileSync(path, "utf8"), qid, judgement);
    writeFileSync(path, r.text);
    console.log(`${qid}: ${r.before} → ${r.count} answers (${r.added} added, ${r.skipped} already there)`);
  }
}
