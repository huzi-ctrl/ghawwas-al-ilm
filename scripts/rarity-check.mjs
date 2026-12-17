// Rarity check: compares each answer's level with how famous it is, measured by the page views
// of its English Wikipedia article over the last 60 days, and writes a report of answers that
// look graded too common or too rare. Advisory only: nothing in the bank is changed.
//
//   npm run rarity:check                         every live question
//   npm run rarity:check -- --question books-tafsir --question sahabah-badr
//   npm run rarity:check -- --category sahabah --min-gap 1
//   npm run rarity:check -- --live               also place the answers the checker accepted
//                                                (read from the live database with wrangler)
//
// Lookups are cached in .cache/rarity-wiki.json, so a second run is quick and kind to Wikipedia.
// Page views measure fame in English, not how readily a Muslim quiz player thinks of an answer:
// treat a flag as a reason to look again, not as a verdict.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findMismatches, placeAmong, titleMatches } from "../src/lib/rarityCheck.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(root, ".cache", "rarity-wiki-v2.json");
const LEVEL_NAMES = ["", "Layman", "Student of Knowledge", "Scholar", "Mufti", "Grand Mufti", "Shaykh al-Islam"];
const USER_AGENT = "GhawwasRarityCheck/1.0 (quiz content review script)";

function parseArgs(argv) {
  const opts = { questions: [], categories: [], minGap: 2, live: false, concurrency: 6, out: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--question") opts.questions.push(argv[++i]);
    else if (a === "--category") opts.categories.push(argv[++i]);
    else if (a === "--min-gap") opts.minGap = Number(argv[++i]);
    else if (a === "--live") opts.live = true;
    else if (a === "--concurrency") opts.concurrency = Number(argv[++i]);
    else if (a === "--out") opts.out = argv[++i];
    else throw new Error(`Unknown option ${a}`);
  }
  return opts;
}

const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
function saveCache() {
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache));
}

/** The search text for an answer: its name without notes in brackets. */
function searchText(text) {
  return text.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
}

async function getJson(url, tries = 3) {
  for (let i = 0; ; i++) {
    const res = await fetch(url, { headers: { "user-agent": USER_AGENT, "api-user-agent": USER_AGENT } });
    if (res.ok) return res.json();
    if (i + 1 >= tries || (res.status !== 429 && res.status < 500)) throw new Error(`${res.status} for ${url}`);
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
}

/**
 * The best English Wikipedia article for an answer and its views over the last 60 days:
 * the top search results whose title shares a word with the answer (or one of its spellings).
 */
async function lookup(answer) {
  const query = searchText(answer.text);
  const forms = [answer.text, ...(answer.aliases ?? [])];
  const pick = (pages) => pages.find((p) => titleMatches(p.title, forms)) ?? null;
  // The cache keeps the search results, not the choice, so a better title rule needs no refetch.
  if (cache[query] !== undefined) return pick(cache[query]);
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1" +
    `&generator=search&gsrlimit=3&gsrsearch=${encodeURIComponent(query)}&prop=pageviews&pvipdays=60`;
  try {
    const data = await getJson(url);
    const pages = (data.query?.pages ?? [])
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
      .map((p) => ({ title: p.title, views: Object.values(p.pageviews ?? {}).reduce((sum, v) => sum + (v ?? 0), 0) }));
    cache[query] = pages;
    return pick(pages);
  } catch (error) {
    console.warn(`  lookup failed for "${query}": ${error.message}`);
    return undefined; // not cached: tried again next run
  }
}

/** Runs `work` on every item, `limit` at a time. */
async function pool(items, limit, work) {
  let next = 0;
  let done = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await work(item);
      if (++done % 200 === 0) {
        console.log(`  ${done} of ${items.length} looked up`);
        saveCache();
      }
    }
  });
  await Promise.all(runners);
}

/** Answers the checker accepted (or a reviewer verified), from the live database. */
function liveArchive() {
  const sql =
    "SELECT id, question_id, input, canonical, level, status, flagged FROM archive_answers WHERE status IN ('ai_accepted', 'verified') ORDER BY question_id, id";
  // Wrangler's own script, run by this Node without a shell, so the SQL reaches it as one
  // argument on every system (a --file query returns no rows, and a Windows shell splits it).
  const wrangler = join(root, "node_modules", "wrangler", "bin", "wrangler.js");
  const raw = execFileSync(process.execPath, [wrangler, "d1", "execute", "ghawwas-al-ilm", "--remote", "--json", "--command", sql], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  return JSON.parse(raw.slice(raw.indexOf("[")))[0].results;
}

const fmt = (n) => n.toLocaleString("en-GB");
const level = (n) => `${n} ${LEVEL_NAMES[n] ?? ""}`.trim();

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const bank = JSON.parse(readFileSync(join(root, "src", "data", "questions.json"), "utf8"));
  let questions = bank.questions.filter((q) => !q.retired);
  if (opts.questions.length) questions = questions.filter((q) => opts.questions.includes(q.id));
  if (opts.categories.length) questions = questions.filter((q) => opts.categories.includes(q.category));
  if (!questions.length) throw new Error("No questions match.");

  const archive = opts.live ? liveArchive().filter((r) => questions.some((q) => q.id === r.question_id)) : [];
  const answers = questions.flatMap((q) => q.answers.filter((a) => !a.archive));
  const extra = archive.map((r) => ({ text: r.canonical || r.input, aliases: [r.input] }));
  console.log(`Looking up ${answers.length + extra.length} answers on Wikipedia (${opts.concurrency} at a time)…`);
  const found = new Map();
  await pool([...answers, ...extra], opts.concurrency, async (a) => found.set(a, await lookup(a)));
  saveCache();

  const lines = [];
  const date = new Date().toISOString().slice(0, 10);
  let flaggedCount = 0;
  let withArticle = 0;
  const sections = [];
  for (const q of questions) {
    const listed = q.answers.filter((a) => !a.archive);
    const items = listed.map((a) => {
      const hit = found.get(a);
      if (hit) withArticle++;
      return { id: a.id, level: a.level, views: hit ? hit.views : null };
    });
    const mismatches = findMismatches(items, opts.minGap);
    const placed = archive
      .filter((r) => r.question_id === q.id)
      .map((r) => {
        const hit = found.get(extra[archive.indexOf(r)]);
        return { row: r, hit, fits: placeAmong(hit ? hit.views : null, items) };
      })
      .filter((p) => p.fits !== null && p.row.level !== null && Math.abs(p.fits - p.row.level) >= opts.minGap);
    if (!mismatches.length && !placed.length) continue;
    flaggedCount += mismatches.length + placed.length;
    const s = [`### ${q.prompt}`, "", `\`${q.id}\` · ${items.filter((i) => i.views !== null).length} of ${items.length} answers have an article`, ""];
    if (mismatches.length) {
      s.push("| Answer | Level now | Views suggest | Views (60 days) | Article |", "|---|---|---|---|---|");
      for (const m of mismatches) {
        const a = listed.find((x) => x.id === m.id);
        const dir = m.suggested < m.level ? "more common" : "rarer";
        s.push(`| ${a.text} | ${level(m.level)} | ${level(m.suggested)} (${dir}) | ${fmt(m.views)} | ${found.get(a).title} |`);
      }
      s.push("");
    }
    if (placed.length) {
      s.push("Accepted by the checker or a reviewer:", "", "| Answer | Level given | Fits among the list at | Views (60 days) | Article |", "|---|---|---|---|---|");
      for (const p of placed) {
        s.push(`| ${p.row.canonical || p.row.input} (${p.row.status}) | ${level(p.row.level)} | ${level(p.fits)} | ${fmt(p.hit.views)} | ${p.hit.title} |`);
      }
      s.push("");
    }
    sections.push(s.join("\n"));
  }

  lines.push(
    `# Rarity check, ${date}`,
    "",
    `${questions.length} questions, ${answers.length} listed answers; ${withArticle} have an English Wikipedia article. ` +
      `Answers whose level is ${opts.minGap} or more from the level their page views suggest (within each question's own mix of levels): ${flaggedCount}.` +
      (opts.live ? ` Includes ${archive.length} answers from the live archive.` : ""),
    "",
    "Page views measure fame in English, not how readily a quiz player thinks of an answer, and a",
    "search can land on the wrong article (check the Article column). Use this to decide what to",
    "look at again; the game promises a rarity never changes once set, so any change is the owners' call.",
    "",
    ...sections
  );
  const out = opts.out ?? join(root, "reports", `rarity-${date}.md`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, lines.join("\n") + "\n");
  console.log(`${flaggedCount} answers to look at again. Report: ${out}`);
}

main().catch((error) => {
  saveCache();
  console.error(error.message);
  process.exit(1);
});
