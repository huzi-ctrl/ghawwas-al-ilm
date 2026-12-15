# Ghawwas al-Ilm: where things stand

Updated 15 December 2026. `npm run check` passes (question bank, daily schedule, types, lint,
205 unit tests) and the browser tests pass on desktop and phone sizes (29 tests, 1 skipped by
design). The git history shows each step: the project as received, then the fixes and features.

## Done

**Bugs from the review**
- Answers kept without the checker now reach reviewers (queued on the device, sent when the API is up).
- Per-address limit on unlisted answers (`SUBMIT_PER_IP_HOURLY`) before anything is written; over it,
  the game keeps the answer and tells the player it will be sent later.
- The daily checker cap is reserved atomically; it can no longer be overshot.
- Checker: `max_tokens` 4096, early stops read as "uncertain", paused turns sent back to finish,
  longer timeouts.
- Limit and outage messages go only to the player who hit them.
- "Same as listed" needs a close spelling or a search source.
- Body size capped while reading; queued answers sent one batch at a time; export timestamp fixed.

**Loose ends**
- Worker renamed `ghawwas-al-ilm` (matches DEPLOYMENT.md).
- Daily dives frozen in `src/data/daily-schedule.json` (`npm run schedule`), validated by `npm run check`.
- esbuild and workerd install scripts approved; line endings pinned to LF.
- Browser tests run (with an installed Chrome via `CHROME_PATH`, or `npx playwright install chromium`).
- Git repository and CI (`.github/workflows/ci.yml`: checks, unit tests, browser tests).
- Home screen copy no longer says rarity comes from how players answer.

**Improvements**
- In-game **Privacy** sheet (Menu → Privacy), true to what the code stores and sends.
- Review decisions record who made them (migration `0002_reviewed_by.sql`; Cloudflare Access
  address, or the name typed on the review page). DEPLOYMENT.md §9a sets up Access.
- Review page: filter by question, search, bulk verify/reject, "show more" paging, checker cost table.
- `npm run review:merge -- <export.json>` adds verified answers to `content/*.txt` at their level.
- Errors in players' browsers are reported to the Worker's logs (message and path only, rate-limited).

**Features**
- Practice by subject (home screen → Practice dives → Subject).
- Challenge links: "Copy challenge link" on a report; the friend gets a card on the home screen
  and the report compares scores. Today's daily dive cannot be sent as a challenge.
- Already in the game before this work: the daily streak, and "answers that would have counted"
  after each question and in the report.

## Still to do (needs you, or a decision)

1. **Cloudflare and secrets** (DEPLOYMENT.md §3–5): `npx wrangler login`, create the D1 database,
   put its id in `wrangler.jsonc`, `npm run db:migrate`, set `ADMIN_TOKEN` and `HASH_SALT`.
   Optionally `ANTHROPIC_API_KEY` with a Console spend limit (costs money).
2. **GitHub**: create a private repository and push this one (`git remote add origin …`,
   `git push -u origin main`); CI starts on the first push.
3. **Content review** by qualified reviewers, including the 20 answers flagged `?`.
4. **Cloudflare Access** in front of `/review/` and `/api/admin/*` (DEPLOYMENT.md §9a).
5. **A contact for privacy requests**: the Privacy sheet doesn't name one, because none was given.
   Add an email address or page once you have one.
6. **Domain** (optional, costs money; DEPLOYMENT.md §8).

## Known limits, left as they are

- The daily dive follows the device's calendar and clock, so a changed clock can preview or replay
  dives. That only matters if scores are ever shared between players.
- Reloading mid-daily-dive re-sends answers the server already saved (it only adds to a count).
- The frozen schedule adds about 55 KB (about 10 KB compressed) to the game's script.
- The checker still uses `web_search_20250305`. `web_search_20260318` is supported by Haiku 5.5,
  but should be tried against the real API (source checking depends on the result format)
  before switching.
- Not built: a full Arabic (right-to-left) interface, sync between devices (needs accounts),
  reminders when a new dive opens (needs notifications), and a shared daily score comparison
  (needs scores sent to the server, which players could fake).

## Old copies

`../_flat-copies/` and `../ghawwas-al-ilm.zip` are the material this started from. Everything in
them is in this folder and in the first commit; delete them when you are happy.
