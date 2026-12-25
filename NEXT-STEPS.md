# Ghawwas al-Ilm: where things stand

Updated 16 December 2026. `npm run check` passes (question bank, daily schedule, types, lint,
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
- "Did you mean …?" for misspelt names of two or more words (the player confirms; never across different people).
- Challenge links: "Copy challenge link" on a report; the friend gets a card on the home screen
  and the report compares scores. Today's daily dive cannot be sent as a challenge.
- Already in the game before this work: the daily streak, and "answers that would have counted"
  after each question and in the report.

**For the original author and coding agents**
- `SETUP-WITH-CLAUDE.md`: a prompt to paste into Claude Code that sets the project up on a new computer.
- `CHANGELOG.md`: everything changed since the original code, for catching up.
- `AGENTS.md` (read by `CLAUDE.md`): how the project fits together, the commands, and the rules
  (secrets, spending, deploying, religious accuracy).
- `npm run setup:cloudflare`: the whole first Cloudflare setup in one command (database, its id
  in `wrangler.jsonc`, tables, reviewer token and salt, first deploy). Safe to run again.

## Accounts and access

| Service | Account | Original author's access |
|---|---|---|
| GitHub | private repository `huzi-ctrl/ghawwas-al-ilm` | Invite as collaborator (step 2) |
| Cloudflare | account set up; Worker `ghawwas-al-ilm`, D1 database `ghawwas-al-ilm` | Invite as Super Administrator (step 3) |
| Anthropic Console | optional, not created yet | Invite as Admin (step 5) |

**Live site:** https://ghawwas-al-ilm.co.uk (www. redirects there). Review page: https://ghawwas-al-ilm.co.uk/review/ · health:
https://ghawwas-al-ilm.co.uk/api/health. The workers.dev address is switched off. The answer checker is off until
an API key is added.

## Still to do, in order

Steps 2–3 take a few minutes and cost nothing.

1. **Upload the code to GitHub.** Done: `huzi-ctrl/ghawwas-al-ilm` (private). The repository's
   **Actions** tab shows the CI runs.

2. **Give the original author GitHub access.** On github.com: the repository → **Settings** →
   **Collaborators** → **Add people** → type their email address → **Add**. They accept the
   email invitation. A collaborator can read, push, branch and merge, but cannot change repository
   settings or delete it. For identical rights, create a free organization (github.com →
   your picture → **Your organizations** → **New organization** → Free), move the repository there
   (**Settings** → **Danger Zone** → **Transfer**), and invite them to the organization as
   **Owner**.

3. **Cloudflare (hosting and database).** Set up and deployed: database created, tables applied
   (migrations 0001 and 0002), reviewer token and salt set.
   Left for you:
   1. Save the **reviewer token** in a password manager and share it with the original author
      privately (not by plain email). Lost it? `npx wrangler secret put ADMIN_TOKEN` sets a new one.
   2. Invite the original author: dashboard → **Manage Account** → **Members** → **Invite** → their
      email → role **Super Administrator - All Privileges** → **Invite**.

4. **Lock the review page:** done. Cloudflare Access application "Ghawwas review page" (Zero Trust Free plan)
   guards `ghawwas-al-ilm.co.uk/review` and `/api/admin`. Only the policy "Ghawwas owners" (both owners' email
   addresses) gets in, by a one-time code sent to that address; sign-ins last 24 hours. The reviewer token is still
   needed after signing in. To add a reviewer: Zero Trust → Access controls → Policies → Ghawwas owners → add
   their email.

5. **The answer checker (optional).** Cheapest: Google's Gemini. At aistudio.google.com create an API key, then
   `npx wrangler secret put GEMINI_API_KEY` (free tier: no web search, Google may use the requests; paid tier: set
   `"CHECKER_SEARCH": "true"` in `wrangler.jsonc` and deploy). See DEPLOYMENT.md. Or Claude: at platform.claude.com: add credits (from $5),
   set a monthly spend limit, create an API key, then `npx wrangler secret put ANTHROPIC_API_KEY`
   and `npm run deploy`. To share the Console: **Settings** → **Members** → **Invite** → role
   **Admin**. Without the checker, unlisted answers wait for a reviewer instead.

6. **Content review** by qualified reviewers, including the 20 answers flagged `?`. **The Urdu** (interface and
   questions, added 24 December 2026) needs a reviewer who reads it well: `src/i18n/ur.tsx`, `src/i18n/tipsUr.ts` and
   `content/urdu/`.

7. **Privacy contact:** done. `privacy@ghawwas-al-ilm.co.uk` is in the Privacy sheet. Cloudflare Email Routing sends it
   to the Worker, which forwards it to every address in the `MAIL_FORWARD_TO` secret (both owners). Each address must be
   verified once under Email Routing → Destination addresses (the original author's is waiting for him to click
   Cloudflare's verification email).

8. **Domain:** done. `ghawwas-al-ilm.co.uk` (and `www.`) is on Cloudflare and serves the game.

## For the original author, on their computer

1. Accept the GitHub (and Cloudflare, Anthropic) invitations from the emails.
2. Install Node.js 22 (nodejs.org, LTS), Git, the GitHub CLI (cli.github.com) and Claude Code.
3. Sign in and get the code:
   ```sh
   gh auth login                                  # GitHub.com, HTTPS, log in with a browser
   gh repo clone huzi-ctrl/ghawwas-al-ilm
   cd ghawwas-al-ilm
   npm ci
   npm run check
   npx wrangler login                             # once the Cloudflare invitation is accepted
   ```
4. Start Claude Code in that folder (`claude`). It reads `CLAUDE.md`, which loads `AGENTS.md`, so
   Claude knows the project, its commands and its rules. With `gh` and `wrangler` signed in,
   Claude can open pull requests, deploy and manage the database on their behalf (and asks first
   before anything that spends money).

## Known limits, left as they are

- The daily dive follows the device's calendar and clock, so a changed clock can preview or replay
  dives. That only matters if scores are ever shared between players.
- Reloading mid-daily-dive re-sends answers the server already saved (it only adds to a count).
- The frozen schedule adds about 55 KB (about 10 KB compressed) to the game's script.
- The checker still uses `web_search_20250305`. `web_search_20260318` is supported by Haiku 5.5,
  but should be tried against the real API (source checking depends on the result format)
  before switching.
- Daily scores are sent by the player's own browser, so the comparison with everyone can be faked.
- Not built: sync between devices (needs accounts) and reminders when a new dive opens (needs
  notifications).

## Old copies

`../_flat-copies/` and `../ghawwas-al-ilm.zip` are the material this started from. Everything in
them is in this folder and in the first commit; delete them when you are happy.
