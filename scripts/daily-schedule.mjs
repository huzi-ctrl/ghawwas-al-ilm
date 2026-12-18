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
// names a question that is no longer asked (or, in the easy schedule, no longer easy); the rest
// stay as they were. "easy" holds the easy-mode daily dives (src/lib/easy.ts), dealt the same way
// from the easy questions only.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dealDailyQuestions, diveNumberFor } from "../src/lib/dailyDeal.ts";
import { isEasyQuestion } from "../src/lib/easy.ts";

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
const easyPool = active.filter(isEasyQuestion);
const isEasy = (id) => isActive(id) && isEasyQuestion(known.get(id));

const args = process.argv.slice(2);
const daysArg = args.indexOf("--days");
const ahead = daysArg >= 0 ? Number(args[daysArg + 1]) : 365;
const today = diveNumberFor(new Date());
const schedule = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : { generatedAt: "", dives: [] };
schedule.easy ??= [];

if (args.includes("--check")) {
  const problems = [];
  for (const [list, label, usable] of [[schedule.dives, "dive", isActive], [schedule.easy, "easy dive", isEasy]]) {
    list.forEach((ids, i) => {
      const n = i + 1;
      if (!Array.isArray(ids) || ids.length !== QUESTIONS_PER_DIVE) problems.push(`${label} ${n}: needs ${QUESTIONS_PER_DIVE} question ids`);
      for (const id of ids ?? []) {
        if (!known.has(id)) problems.push(`${label} ${n}: no question "${id}" in the bank`);
        else if (n >= today && !usable(id)) problems.push(`${label} ${n}: "${id}" can no longer be asked there; run npm run schedule`);
      }
    });
  }
  if (schedule.easy.length < schedule.dives.length) problems.push("the easy schedule is shorter than the normal one: run npm run schedule");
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

/** Keeps the days already dealt that can still be asked, and deals the rest from the pool. */
function freeze(previous, pool, usable) {
  const dives = [];
  let kept = 0;
  let redealt = 0;
  for (let n = 1; n <= today + ahead; n++) {
    const existing = previous[n - 1];
    const valid = Array.isArray(existing) && existing.length === QUESTIONS_PER_DIVE && existing.every((id) => known.has(id));
    if (valid && (n <= today || existing.every(usable))) {
      dives.push(existing);
      kept++;
      continue;
    }
    if (existing) redealt++;
    dives.push(dealDailyQuestions(n, pool, QUESTIONS_PER_DIVE).map((q) => q.id));
  }
  return { dives, kept, redealt };
}

const normal = freeze(schedule.dives, active, isActive);
const easy = freeze(schedule.easy, easyPool, isEasy);
const lines = (list) => JSON.stringify(list).replace(/\],\[/g, "],\n[");
writeFileSync(
  out,
  `{"generatedAt":${JSON.stringify(new Date().toISOString().slice(0, 10))},"dives":${lines(normal.dives)},\n"easy":${lines(easy.dives)}}\n`
);
for (const [label, r] of [["daily schedule", normal], ["easy schedule", easy]]) {
  console.log(`${label}: dives 1-${r.dives.length} (today is dive ${today}); ${r.kept} kept, ${r.redealt} dealt again, ${r.dives.length - r.kept - r.redealt} new`);
}
