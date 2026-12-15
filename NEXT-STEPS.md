# Ghawwas al-Ilm: review fixes, loose ends and the road to launch

Written 15 December 2026, after a code review. `npm run check` passes (question bank, types,
lint, 190 unit tests). The Playwright browser tests (`npm run test:e2e`) were not run.

## Fixed in this pass

| # | Problem | Fix | Where |
|---|---|---|---|
| 1 | Answers kept for review without the answer checker (no API key, checker switched off, or no API when the dive started) were never sent to the server, so reviewers never saw them | Every pending answer the server doesn't already have is queued on the device and sent straight away when the API is up | `src/components/GameProvider.tsx`, `answersToQueue` in `src/lib/game.ts` |
| 2 | Anyone could flood the answer archive and use up D1's daily writes: the per-address limit only covered checker calls | New limit on unlisted answers per address per hour (`SUBMIT_PER_IP_HOURLY`, default 60), applied before anything is written. Over the limit the API replies 429 and the game keeps the answer queued | `worker/api.ts`, `wrangler.jsonc`, `DEPLOYMENT.md` |
| 3 | Requests arriving together could take the checker past its daily cap | The day's call is reserved in one SQL statement before the model is called | `reserveCheck` in `worker/api.ts` |
| 4 | Checker replies were often cut off (`max_tokens` 1024 shared with thinking); `max_tokens` / `pause_turn` / `refusal` stops were never read; tight timeouts | `max_tokens` 4096; early stops become "uncertain" explicitly; checker timeout 22 s, game wait 26 s | `worker/verifier.ts`, `src/config/rules.ts` |
| 5 | A "too many from here" or outage message was saved on the answer and shown to every later player, and reset the retry timer | Those messages go to that player only; the saved answer keeps a general reason; the row is untouched when the checker wasn't called | `savePending` in `worker/api.ts` |
| 6 | The checker could be talked into crediting any listed answer ("same as listed" needed no source) | The checker's "same as listed" verdict is accepted only if the spelling is close to that answer's own forms or a search source backs it; otherwise the answer waits for a reviewer | `aliasIsSupported` in `worker/api.ts` |
| 7 | Small ones | Body size capped while reading (no `content-length` needed); export timestamp uses the injected clock; sending queued answers runs one batch at a time (no double sends); comment said familiarity runs 1–5 | `worker/api.ts`, `src/lib/remote.ts`, `worker/verifier.ts` |

13 new tests cover these; the API ones were checked to fail on the old code.

## Loose ends (known, not done)

1. **Worker name.** `wrangler.jsonc` names the Worker `play`, but `DEPLOYMENT.md` expects
   `ghawwas-al-ilm` (its address and dashboard steps). Pick one and make them agree.
2. **`database_id`** in `wrangler.jsonc` is still the placeholder (filled in during setup).
3. **Blocked install scripts.** npm 11 blocked `workerd`'s install script during `npm ci`. Run
   `npm install-scripts ls`, then approve it, before `wrangler dev` / deploy.
4. **Browser tests not run.** Run `npx playwright install chromium` then `npm run test:e2e`.
5. **No version control or CI.** The project isn't a git repository, and `tsconfig.tsbuildinfo`
   (a build cache) is in the zip.
6. **Daily dives move when the bank changes.** `daily.ts` deals questions from the current bank,
   so adding or retiring a question reshuffles future daily dives, and today's if it happens
   mid-day. Freeze the schedule (store each day's question ids) before launch. The comment
   there still mentions Supabase.
7. **Daily dive uses the device's calendar and clock.** Changing the clock lets a player preview
   or replay dives. That doesn't matter while scores stay on the device, but it does once you add
   anything shared.
8. **A 429 reads as "could not be reached"** to the player (the answer is kept, so nothing is
   lost). The wording could say "sent later".
9. **Reloading mid-daily-dive** re-sends answers the server already saved (only adds to its
   `times_submitted` count).
10. **The checker doesn't continue after `pause_turn`.** It now counts as "uncertain" instead of
    being resumed.
11. **Content.** 20 answers are flagged `?` for review, and the README asks for qualified
    reviewers to check the bank before calling it verified.
12. **Old copies.** `../_flat-copies/` and `../ghawwas-al-ilm.zip` can be deleted once you are
    happy with this folder.

## Improvements and what's missing

- **Privacy notice.** The server keeps the answers players type plus a salted, daily-changing
  hash of their address. Say so on the site before launch.
- **Reviewer access.** There is one shared `ADMIN_TOKEN` and no record of who reviewed what. Put
  Cloudflare Access in front of `/review/` and `/api/admin/*`, and save the reviewer on each
  decision.
- **Review page.** Add search, filter by question, bulk verify/reject, and show the checker's
  suggested listed answer on "another way of writing" cases.
- **Back into the bank.** Reviewed answers go into `content/*.txt` by hand from the export. A
  script that merges them (with levels) would close the loop.
- **Error reporting in the browser.** Only the Worker has logs (`observability`); errors players
  hit in the game are invisible.
- **Cost view.** `checker_usage` is only visible as JSON (`/api/admin/stats`). Add a small chart
  on the review page.
- **Checker search tool.** It uses `web_search_20250305`; Haiku 5.5 supports
  `web_search_20260318` (dynamic filtering). Test that source checking still works before
  switching.
- **Accessibility pass.** Test the timed phases with a screen reader, with reduced motion and on
  small phones.

## New feature ideas

- **Streaks**, and a reminder when a new daily dive opens.
- **Missed answers after a dive:** the best-known answers the player didn't give, with sources,
  so each dive teaches something.
- **Challenge a friend:** a link that replays the same seven questions.
- **Category practice:** dive only Qur'an, only fiqh, and so on.
- **Full Arabic interface (right-to-left).** The questions already have Arabic prompts.
- **Optional sync between devices** (today there is a backup file only).
- **Daily score distribution:** "you beat 70% of divers today", from scores only. The game
  deliberately records no answer counts, so keep it to scores.

## Path to production

1. **Decide** the Worker name (loose end 1) and freeze the daily schedule (loose end 6).
2. **Version control:** `git init`, a private GitHub repository, and CI that runs
   `npm run check` and the browser tests on every push.
3. **Cloudflare** (DEPLOYMENT.md §3–5): `npx wrangler login`, create the D1 database, set
   `database_id`, `npm run db:migrate`, set `ADMIN_TOKEN` and `HASH_SALT`. Optionally add
   `ANTHROPIC_API_KEY` with a Console spend limit (this costs money).
4. **Deploy** to the free `workers.dev` address (`npm run deploy`) and run the smoke test in
   DEPLOYMENT.md §7, including one answer with the checker off and one with it on.
5. **Soft launch** to a small group for a week or two. Watch `/api/admin/stats`, D1 usage in the
   dashboard and the review queue; tune `CHECKER_DAILY_LIMIT` and `SUBMIT_PER_IP_HOURLY`.
6. **Before the public launch:** qualified review of the question bank, the privacy notice,
   Cloudflare Access on the review page, the first database backup (`npm run db:backup`), and a
   practised rollback (`npx wrangler rollback`).
7. **Launch.** Add a custom domain if you want one (costs money; DEPLOYMENT.md §8), and keep the
   address stable: progress lives in each player's browser for that address.
