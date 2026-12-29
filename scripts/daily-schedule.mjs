// Freezes the daily dives into src/data/daily-schedule.json, so editing the question bank never
// changes a dive that players may already have played or are about to play.
//
//   npm run schedule                 keep the days up to a week from now, deal the rest from
//                                    every question in play, a year ahead
//   npm run schedule -- --days 500   deal 500 days ahead instead
//   npm run schedule -- --check      fail if the schedule names unknown questions, uses a
//                                    retired question on a day still to come, never uses a
//                                    question in play, repeats one too soon, has a day more than a
//                                    week ahead without the mix, or runs out soon
//
// Days up to and including today are never changed. The HOLD_DAYS after it are kept too, so a
// pull request may wait that long before it is merged; there only a question that is no longer
// asked (or, in the easy schedule, no longer easy) is swapped, and from two days after today a
// question asked less than CLOSE_REPEAT days before. If a pull request has waited
// longer, take main's schedule file and run this again before merging. Every normal dive dealt has
// at least two easy questions and at most two hard ones (DAILY_MIX, src/lib/dailyDeal.ts). "easy" holds the easy-mode
// daily dives (src/lib/easy.ts), dealt the same way from the easy questions only.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CLOSE_REPEAT, DAILY_MIX, dealSchedule, diveNumberFor } from "../src/lib/dailyDeal.ts";
import { isEasyQuestion } from "../src/lib/easy.ts";
import { createLookalikes } from "../src/lib/lookalikes.ts";

const QUESTIONS_PER_DIVE = 7;
/** The check fails when fewer days than this are scheduled after today, and warns below WARN_DAYS. */
const MIN_DAYS = 14;
const WARN_DAYS = 60;
/** Days after today that stay as they were dealt. */
const HOLD_DAYS = 7;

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
  for (const [list, label, pool] of [[schedule.dives, "daily", active], [schedule.easy, "easy", easyPool]]) {
    const used = new Set(list.flat());
    const missing = pool.filter((q) => !used.has(q.id)).map((q) => q.id);
    if (missing.length) problems.push(`the ${label} schedule never asks ${missing.join(", ")}: run npm run schedule`);
  }
  for (const [list, label] of [[schedule.dives, "dive"], [schedule.easy, "easy dive"]]) {
    const last = new Map();
    list.forEach((ids, i) => {
      const n = i + 1;
      for (const id of ids ?? []) {
        if (n > today + 1 && n - (last.get(id) ?? -Infinity) < CLOSE_REPEAT) {
          problems.push(`${label} ${n}: "${id}" was asked ${n - last.get(id)} days before; run npm run schedule`);
        }
        last.set(id, n);
      }
    });
  }
  // The days this script would deal again: the ones before were dealt already, some without the mix.
  schedule.dives.forEach((ids, i) => {
    if (i + 1 <= today + HOLD_DAYS) return;
    const has = (difficulty) => ids.filter((id) => known.get(id)?.difficulty === difficulty).length;
    if (has("easy") < DAILY_MIX.easy || has("hard") > DAILY_MIX.hard) {
      problems.push(`dive ${i + 1}: has ${has("easy")} easy and ${has("hard")} hard questions; run npm run schedule`);
    }
  });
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

const alike = createLookalikes();
const deal = (previous, pool, mix) => {
  const dives = dealSchedule(previous, pool, {
    today,
    keep: today + HOLD_DAYS,
    until: today + ahead,
    count: QUESTIONS_PER_DIVE,
    categoryOf: (id) => known.get(id)?.category,
    alike,
    mix,
  });
  return { dives, kept: dives.filter((ids, i) => String(ids) === String(previous[i])).length };
};

const normal = deal(schedule.dives, active, DAILY_MIX);
const easy = deal(schedule.easy, easyPool);
const lines = (list) => JSON.stringify(list).replace(/\],\[/g, "],\n[");
writeFileSync(
  out,
  `{"generatedAt":${JSON.stringify(new Date().toISOString().slice(0, 10))},"dives":${lines(normal.dives)},\n"easy":${lines(easy.dives)}}\n`
);
for (const [label, r] of [["daily schedule", normal], ["easy schedule", easy]]) {
  console.log(`${label}: dives 1-${r.dives.length} (today is dive ${today}); ${r.kept} as before, ${r.dives.length - r.kept} dealt`);
}
