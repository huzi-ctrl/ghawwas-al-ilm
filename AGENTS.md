<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Ghawwas al-Ilm: guide for coding agents

A daily diving game of Islamic knowledge. Players get seven questions a day and give answers
with many correct options; rarer correct answers dive deeper.

**Start here:** read `CHANGELOG.md`. It lists everything changed since the original code was
sent (commit `bbe4351`), including the database migration to run before the next deploy. Then
`NEXT-STEPS.md` (status, accounts, open items), `README.md`, `DEPLOYMENT.md` (hosting) and
`content/README.md` (the question files).

**Live:** https://ghawwas-al-ilm.co.uk, the only address (Cloudflare Worker `ghawwas-al-ilm`, D1
database `ghawwas-al-ilm`). `npm run deploy` updates it; check `/api/health` afterwards.

## Who works on this

The game's original author wrote it and sent the code; a collaborator set up the GitHub
repository, the CI and the hosting steps, fixed the review findings and added features (all in
`CHANGELOG.md`). Both now work on the same repository with full rights, and either may ask you
for any change: code, content, configuration, deployment. Pull before you start
(`git pull`), work on a branch, and open a pull request so the other sees the change.
**The repository is public** (since 17 December 2026) and `main` is protected: changes arrive by pull
request, CI's `check` must pass and one approving review is needed (the repository admin is
exempt). Merging to `main` starts a deploy (`.github/workflows/deploy.yml`) that waits for the
repository owner's approval in the "production" environment. Do not deploy from your own machine.
Being public, never commit secrets, `.dev.vars` or anyone's personal details. Accounts
are listed in `NEXT-STEPS.md` under "Accounts and access", never here.

When you finish a change that the other person should know about, add a line to
`CHANGELOG.md` under a dated heading at the top.

## How it fits together

| Part | Where | Notes |
|---|---|---|
| The game (website) | `src/standalone/main.tsx`, `src/components/`, `src/lib/` | Single page, hash routes `#dive` and `#report`. Built by `scripts/build-web.mjs` (esbuild) into `dist/site`. `src/app/` holds Next.js routes used only for development (`npm run dev`). |
| Game rules | `src/lib/game.ts` (pure reducer), `src/config/rules.ts` | State machine; keep it pure and tested. |
| Saved progress | `src/lib/storage.ts` | Players' browsers only (localStorage). No accounts. |
| Daily dives | `src/data/daily-schedule.json` (frozen, read only by the server), `worker/daily.ts` (`/api/today`, `/api/dives/<n>`), `src/lib/daily.ts`, `scripts/daily-schedule.mjs` | Days turn at midnight UK time, by the server's clock; never ship the schedule to the browser. Never hand-edit past days. `npm run schedule` keeps days up to a week from now and deals the rest from every question in play, so new questions join; the check fails if one is missing. Normal dives dealt have two easy, three medium and two hard questions (`DAILY_MIX`). |
| Easy mode | `src/lib/easy.ts`, `settings.easy`, the `easy` list in `src/data/daily-schedule.json` | One switch in Settings, also offered once to a new player after the language choice (`EasyOffer.tsx`, `settings.offerEasy`): easy questions by rule, its own daily dive, 5 s to read and 40 s of breath, results kept apart (`easy-<n>`, own streak, `?easy=1` scores, half rank points, not on friends' boards). |
| Halaqa (live multiplayer) | `src/lib/room.ts` (rules), `worker/room.ts` (Durable Object `DiveRoom`, binding `ROOMS`), `src/lib/roomClient.ts`, `src/components/screens/RoomScreen.tsx` | Private rooms by 4-letter code. The host sets 5/10/15 questions, the time per question and easy or all questions; everyone answers each question at once, in private (3 tries); rarity points plus a speed bonus for the first three right answers; answers shown after each question, totals at the end. Live checks may land up to 6 s after time is up, within `ROOM_CHECKS_DAILY`. |
| Question bank | `content/*.txt` → `npm run bank` → `src/data/questions.json` | Edit the text files, never the JSON. Answers carry a rarity level 1–6. |
| Languages (English, Arabic, Urdu) | `src/i18n/` (interface text), `src/lib/urdu.ts`, `content/urdu/*.txt` → `npm run bank` → `src/data/questions.ur.json` | A change to interface text needs all three. Arabic mode keeps the questions in English and Arabic, and has the near-miss notes in Arabic (the last field of a `near:` line in `content/*.txt`); Urdu mode has the questions, the answers' names and the near-miss notes in Urdu too, fetched only by players who choose it. New questions and answers need an Urdu line, and new near misses an Arabic note (`npm run bank` lists what is missing; it never fails the check). |
| API | `worker/index.ts`, `worker/api.ts`, `worker/db.ts` | Cloudflare Worker; only `/api/*` runs code. D1 database `ghawwas-al-ilm`. |
| Visitors and retention | `src/lib/dayCount.ts`, `worker/visitors.ts`, `day_counts`, `play_returns`, `dive_counts` | The browser keeps its own first and last day of play and sends only how many days ago they were; the site keeps totals. No player id, on purpose (UK rules would then need consent). Off switch in the Privacy sheet. Shown on the review page and in the nightly email. |
| Friends' groups | `worker/groups.ts`, `src/lib/groups.ts`, `src/components/friends/Friends.tsx` | Private leaderboards of daily dive totals, joined by code; no accounts (a device secret, stored hashed). |
| Rarity grading | `npm run rarity:grade` (`scripts/rarity-grade.mjs`) | Gemini grades each question's answers 1–6 (needs GEMINI_API_KEY in `.dev.vars`); report in `reports/`. |
| Daily summary email | `worker/summary.ts`, `scheduled()` in `worker/index.ts` | 20:00 UTC to MAIL_FORWARD_TO via the `send_email` binding; `SUMMARY_EMAIL: "off"` stops it. The same handler rechecks glitched answers every hour (`17 * * * *`). |
| Rarity check | `npm run rarity:check` (`scripts/rarity-check.mjs`, `src/lib/rarityCheck.ts`) | Advisory: compares levels with Wikipedia page views; writes `reports/rarity-<date>.md`. |
| Site email | `worker/mail.ts` | Mail to privacy@ghawwas-al-ilm.co.uk reaches the Worker's `email()` handler (Email Routing rule "Send to a Worker") and is forwarded to the addresses in the `MAIL_FORWARD_TO` secret. |
| Answer checker | `worker/checker.ts` picks `worker/gemini.ts` or `worker/verifier.ts` | Gemini (`GEMINI_API_KEY`, model `gemini-3.5-flash-lite`, Google Search only if `CHECKER_SEARCH` is `true`) or Claude (`ANTHROPIC_API_KEY`, `claude-haiku-5-5`, web search), by raw `fetch`. Off without a key. Grades answers 1–6. Accepted answers are final (no review) and listed in the nightly summary email; only unsure answers wait for review (glitches are rechecked hourly by `recheckPending`). Accepted answers stay in the database unless an owner asks to merge them into `content/`. |
| Checker's route and backups | `worker/relay.ts`, `worker/relayFetch.ts`, `worker/backup.ts` | Checker calls go out from a Durable Object in the EU (binding `CHECKER_RELAY`), because Google refuses calls from some places a player's connection may pass through (Hong Kong). If every Gemini model is busy, slow (12 s in all) or refuses, or Gemini is not offered in the player's country (`NO_GEMINI` in `checker.ts`), free backups are asked in turn: Gemma 4 on Cloudflare Workers AI (binding `AI`, `BACKUP_DAILY_LIMIT` a day), then on OpenRouter (`OPENROUTER_API_KEY`). Their verdicts are flagged on the review page. Free only: ask before anything paid. |
| Database schema | `worker/migrations/*.sql` | Add a new numbered file; never edit an applied one. Tests apply all of them. |
| Review page | `review-app/` (served at `/review/`) | Reviewers verify or reject unlisted answers. Needs `ADMIN_TOKEN`; Cloudflare Access recommended. |
| Reviewed answers back into content | `npm run review:merge -- <export.json>` | Then `npm run bank`. |

## Commands

```sh
npm ci                     # install (Node 22.6 or newer)
npm run check              # bank, schedule, types, lint, unit tests: must pass before any commit
npm run test:e2e           # browser tests (npx playwright install chromium once)
npm run dev:site           # build and run the real site + Worker locally (wrangler dev --local)
npm run db:migrate:local   # tables for the local database
npm run setup:cloudflare   # first-time Cloudflare setup (after npx wrangler login)
npm run deploy             # build and deploy to Cloudflare
npm run db:migrate         # apply new migrations to the live database (before deploying them)
```

For local review-page testing put `ADMIN_TOKEN=<any 16+ chars>` in `.dev.vars` (gitignored);
never commit it.

## Rules

- **Secrets** (`ADMIN_TOKEN`, `HASH_SALT`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`, `MAIL_FORWARD_TO`) live only in Cloudflare
  (`npx wrangler secret put NAME`) and in `.dev.vars` locally. Never write them into code, docs,
  commits or chat.
- **Spending money** (Anthropic credits, a domain, paid Cloudflare plans) is the owners' decision:
  ask first, every time.
- **Deploying** changes the public site: run `npm run check` first, and say what will change.
  Run `npm run db:migrate` before deploying code that needs a new migration.
- **Religious content**: answers, rarities and sources must be accurate. Do not invent sources or
  answers; mark anything uncertain for a qualified reviewer (`?` in the content files) instead.
- Keep `src/lib/game.ts` pure, add tests next to what you change (`*.test.ts`), and keep the
  privacy sheet (`src/components/chrome/Sheets.tsx`) true to what the code stores and sends.
- Commit to a branch and open a pull request on GitHub; CI (`.github/workflows/ci.yml`) runs the
  checks and browser tests. Do not push to `main` directly unless an owner asks.
