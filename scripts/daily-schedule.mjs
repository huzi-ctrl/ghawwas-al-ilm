// Freezes the daily dives into src/data/daily-schedule.json, so editing the question bank never
// changes a dive that players may already have played or are about to play.
//
//   npm run schedule                 keep every day up to today, fill or repair the rest, and
//                                    extend the schedule to a year ahead
//   npm run schedule -- --days 500   extend it to 500 days ahead instead
//   npm run schedule -- --check      fail if the schedule names unknown questions, uses a
//                                    retired question on a day still to come, or runs out soon
//
// Days up to and including today are never changed. A later day is dealt again only when it
// names a question that is no longer asked; the rest stay as they were.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dealDailyQuestions, diveNumberFor } from "../src/lib/dailyDeal.ts";

const QUESTIONS_PER_DIVE = 7;
/** The check fails when fewer days than this are scheduled after today, and warns below WARN_DAYS. */
const MIN_DAYS = 14;
const WARN_DAYS = 60;

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "src/data/daily-schedule.json");
const bank = JSON.parse(readFileSync(join(root, "src/data/questions.json"), "utf8"));
const known = new Map(bank.questions.map((q) => [q.id, q]));
const active = bank.questions.filter((q) => !q.retired);
const isActive = (id) => known.has(id) && !known.get(id).retired;

const args = process.argv.slice(2);
const daysArg = args.indexOf("--days");
const ahead = daysArg >= 0 ? Number(args[daysArg + 1]) : 365;
const today = diveNumberFor(new Date());
const schedule = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : { generatedAt: "", dives: [] };

if (args.includes("--check")) {
  const problems = [];
  schedule.dives.forEach((ids, i) => {
    const n = i + 1;
    if (!Array.isArray(ids) || ids.length !== QUESTIONS_PER_DIVE) problems.push(`dive ${n}: needs ${QUESTIONS_PER_DIVE} question ids`);
    for (const id of ids ?? []) {
      if (!known.has(id)) problems.push(`dive ${n}: no question "${id}" in the bank`);
      else if (n >= today && !isActive(id)) problems.push(`dive ${n}: "${id}" is retired; run npm run schedule`);
    }
  });
  const left = schedule.dives.length - today;
  if (left < MIN_DAYS) problems.push(`only ${Math.max(0, left)} days are scheduled after today: run npm run schedule`);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  if (left < WARN_DAYS) console.warn(`daily schedule: ${left} days left after today; extend it soon with npm run schedule`);
  console.log(`daily schedule is valid: dives 1-${schedule.dives.length} (today is dive ${today})`);
  process.exit(0);
}

const dives = [];
let kept = 0;
let redealt = 0;
for (let n = 1; n <= today + ahead; n++) {
  const existing = schedule.dives[n - 1];
  const valid = Array.isArray(existing) && existing.length === QUESTIONS_PER_DIVE && existing.every((id) => known.has(id));
  if (valid && (n <= today || existing.every(isActive))) {
    dives.push(existing);
    kept++;
    continue;
  }
  if (existing) redealt++;
  dives.push(dealDailyQuestions(n, active, QUESTIONS_PER_DIVE).map((q) => q.id));
}
writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), dives }, null, 0).replace(/\],\[/g, "],\n[") + "\n");
console.log(`daily schedule: dives 1-${dives.length} (today is dive ${today}); ${kept} kept, ${redealt} dealt again, ${dives.length - kept - redealt} new`);
