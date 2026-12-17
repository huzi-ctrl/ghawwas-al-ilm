// Rarity grading with Gemini: asks the model to grade every answer of each question from 1
// (almost anyone would say it) to 6 (only specialists), then reports where its grade and the
// bank's level are two or more apart. Advisory only: nothing in the bank is changed.
//
//   npm run rarity:grade                          every live question
//   npm run rarity:grade -- --question books-tafsir --category sahabah --min-gap 1
//
// Needs GEMINI_API_KEY in .dev.vars (never printed). Sends only the bank's own questions and
// answers, one request per question, a few seconds apart for the free tier's limits. Grades are
// cached in .cache/rarity-grades.json by question and answer list, so a re-run asks only about
// questions that changed. Report: reports/rarity-ai-<date>.md.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(root, ".cache", "rarity-grades.json");
const API = "https://generativelanguage.googleapis.com/v1beta";
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const LEVEL_NAMES = ["", "Layman", "Student of Knowledge", "Scholar", "Mufti", "Grand Mufti", "Shaykh al-Islam"];

const INSTRUCTIONS = `You grade answers for Ghawwas al-Ilm, a quiz game about Islamic knowledge. A question has many correct answers. For every answer listed, judge how likely a quiz player is to THINK OF IT when answering the question, from 1 to 6:
1 almost anyone, Muslim or not, would say it;
2 most practising Muslims would think of it;
3 people who have studied a little;
4 serious students of knowledge;
5 advanced students;
6 only specialists.
Judge how readily it comes to mind for THIS question, not how important or old it is. Use the whole scale. Reply with JSON only: {"grades": [{"id": "<answer id>", "level": 1-6}, ...]} with one entry for every answer, in the order given.`;

function parseArgs(argv) {
  const opts = { questions: [], categories: [], minGap: 2, delayMs: 4500 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--question") opts.questions.push(argv[++i]);
    else if (a === "--category") opts.categories.push(argv[++i]);
    else if (a === "--min-gap") opts.minGap = Number(argv[++i]);
    else if (a === "--delay") opts.delayMs = Number(argv[++i]);
    else throw new Error(`Unknown option ${a}`);
  }
  return opts;
}

/** GEMINI_API_KEY from the environment or .dev.vars; the value is never logged. */
function apiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const file = join(root, ".dev.vars");
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = /^\s*GEMINI_API_KEY\s*=\s*"?([^"\s]+)"?\s*$/.exec(line);
      if (m) return m[1];
    }
  }
  throw new Error("No GEMINI_API_KEY: put GEMINI_API_KEY=… in .dev.vars (it is gitignored).");
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const saveCache = () => {
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache));
};

/** A cache key that changes when a question's answer list changes. */
function signatureOf(q, answers) {
  return `${q.id}|${answers.map((a) => a.id).join(",")}`;
}

async function grade(key, q, answers) {
  const list = answers.map((a) => `${a.id}: ${a.text}${a.textAr ? ` (${a.textAr})` : ""}`).join("\n");
  const body = {
    systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
    contents: [{ role: "user", parts: [{ text: `QUESTION: ${q.prompt}\nANSWERS (id: name):\n${list}` }] }],
    generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8192 },
  };
  for (let attempt = 0; attempt < 6; attempt++) {
    const model = MODELS[attempt % 2 === 0 ? 0 : 1];
    const res = await fetch(`${API}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90_000),
    }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
    if (res.ok) {
      const data = await res.json();
      const text = (data.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      try {
        const parsed = JSON.parse(text);
        const out = {};
        for (const g of parsed.grades ?? []) {
          if (typeof g?.id === "string" && Number.isInteger(g.level) && g.level >= 1 && g.level <= 6) out[g.id] = g.level;
        }
        if (Object.keys(out).length >= answers.length * 0.8) return { model, grades: out };
        console.warn(`  ${q.id}: only ${Object.keys(out).length} of ${answers.length} graded, asking again`);
      } catch {
        console.warn(`  ${q.id}: unreadable reply, asking again`);
      }
    } else {
      const detail = (await res.text()).slice(0, 120).replace(/\s+/g, " ");
      console.warn(`  ${q.id}: ${model} ${res.status} ${detail}`);
      if (res.status === 400 || res.status === 401 || res.status === 403) throw new Error(`Gemini refused the request (${res.status}). Check the key.`);
    }
    await sleep(5000 * (attempt + 1));
  }
  return null;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const key = apiKey();
  const bank = JSON.parse(readFileSync(join(root, "src", "data", "questions.json"), "utf8"));
  let questions = bank.questions.filter((q) => !q.retired);
  if (opts.questions.length) questions = questions.filter((q) => opts.questions.includes(q.id));
  if (opts.categories.length) questions = questions.filter((q) => opts.categories.includes(q.category));
  if (!questions.length) throw new Error("No questions match.");

  let asked = 0;
  for (const [i, q] of questions.entries()) {
    const answers = q.answers.filter((a) => !a.archive);
    const sig = signatureOf(q, answers);
    if (cache[q.id]?.sig === sig) continue;
    if (asked++ > 0) await sleep(opts.delayMs);
    console.log(`[${i + 1}/${questions.length}] ${q.id} (${answers.length} answers)`);
    const result = await grade(key, q, answers);
    if (result) {
      cache[q.id] = { sig, ...result, at: new Date().toISOString() };
      saveCache();
    }
  }

  const date = new Date().toISOString().slice(0, 10);
  const sections = [];
  let compared = 0;
  let flagged = 0;
  const shift = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // bank level minus AI grade, offset by 5
  for (const q of questions) {
    const graded = cache[q.id];
    if (!graded) continue;
    const rows = [];
    for (const a of q.answers.filter((x) => !x.archive)) {
      const ai = graded.grades[a.id];
      if (!ai) continue;
      compared++;
      shift[a.level - ai + 5]++;
      if (Math.abs(ai - a.level) >= opts.minGap) rows.push({ a, ai });
    }
    if (!rows.length) continue;
    flagged += rows.length;
    rows.sort((x, y) => Math.abs(y.ai - y.a.level) - Math.abs(x.ai - x.a.level));
    sections.push(
      [
        `### ${q.prompt}`,
        "",
        `\`${q.id}\` · graded by ${graded.model}`,
        "",
        "| Answer | Level now | Gemini's grade |",
        "|---|---|---|",
        ...rows.map(({ a, ai }) => `| ${a.text} | ${a.level} ${LEVEL_NAMES[a.level]} | ${ai} ${LEVEL_NAMES[ai]} (${ai < a.level ? "more common" : "rarer"}) |`),
        "",
      ].join("\n")
    );
  }
  const spread = shift
    .map((n, i) => (n ? `${i - 5 > 0 ? "+" : ""}${i - 5}: ${n}` : null))
    .filter(Boolean)
    .join(", ");
  const report = [
    `# Rarity grading by Gemini, ${date}`,
    "",
    `${questions.length} questions; ${compared} answers graded. Answers where Gemini's grade and the bank's level are ${opts.minGap} or more apart: ${flagged}.`,
    "",
    `Bank level minus Gemini's grade, over every graded answer: ${spread}.`,
    "",
    "Gemini judges from what it knows, without searching, and can be wrong about obscure answers.",
    "Use this to decide what to look at again; the game promises a rarity never changes once set,",
    "so any change is the owners' call (edit the level lines in content/*.txt, then npm run bank).",
    "",
    ...sections,
  ].join("\n");
  const out = join(root, "reports", `rarity-ai-${date}.md`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, report + "\n");
  console.log(`${compared} answers graded, ${flagged} to look at again. Report: ${out}`);
}

main().catch((error) => {
  saveCache();
  console.error(error.message);
  process.exit(1);
});
