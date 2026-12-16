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
- Challenge links: "Copy challenge link" on a report; the friend gets a card on the home screen
  and the report compares scores. Today's daily dive cannot be sent as a challenge.
- Already in the game before this work: the daily streak, and "answers that would have counted"
  after each question and in the report.

**For a second developer and coding agents**
- `AGENTS.md` (read by `CLAUDE.md`): how the project fits together, the commands, and the rules
  (secrets, spending, deploying, religious accuracy).
- `npm run setup:cloudflare`: the whole first Cloudflare setup in one command (database, its id
  in `wrangler.jsonc`, tables, reviewer token and salt, first deploy). Safe to run again.

## Accounts and access

| Service | Account | Second owner's access |
|---|---|---|
| GitHub | private repository `lrnr2drvr-cpu/ghawwas-al-ilm` | Invite as collaborator (step 2) |
| Cloudflare | not created yet | Invite as Super Administrator (step 3) |
| Anthropic Console | optional, not created yet | Invite as Admin (step 5) |

## Still to do, in order

Steps 1–3 take about 20 minutes and cost nothing.

1. **Upload the code to GitHub.** The private repository exists but is empty: GitHub refused the
   push because this computer's GitHub sign-in may not add CI workflow files. In a terminal:
   ```sh
   gh auth refresh -h github.com -s workflow   # approve "workflow" in the browser that opens
   git push -u origin main                       # run inside the ghawwas-al-ilm folder
   ```
   Then open the repository's **Actions** tab: the "CI" run should turn green in about 5 minutes.

2. **Give the second owner GitHub access.** On github.com: the repository → **Settings** →
   **Collaborators** → **Add people** → type their email address → **Add**. They accept the
   email invitation. A collaborator can read, push, branch and merge, but cannot change repository
   settings or delete it. For identical rights, create a free organization (github.com →
   your picture → **Your organizations** → **New organization** → Free), move the repository there
   (**Settings** → **Danger Zone** → **Transfer**), and invite them to the organization as
   **Owner**.

3. **Cloudflare (hosting and database).**
   1. Create a free account at dash.cloudflare.com (if you have none).
   2. Invite the second owner: dashboard → **Manage Account** → **Members** → **Invite** → their
      email → role **Super Administrator - All Privileges** → **Invite**.
   3. Either of you, inside the project folder:
      ```sh
      npm ci
      npx wrangler login          # sign in to Cloudflare in the browser
      npm run setup:cloudflare    # database, tables, secrets, first deploy
      ```
      It prints the site's address and the **reviewer token** once: save the token in a password
      manager and share it with the second owner privately (not by plain email).
   4. Commit the database id it wrote into `wrangler.jsonc` and push.
   5. Open `<address>/api/health`: expect `"database":true,"review":true` (`"checker":false` until
      step 5).

4. **Lock the review page** with Cloudflare Access (DEPLOYMENT.md §9a, free). List both owners'
   and every reviewer's email addresses in the policy.

5. **The answer checker (optional, costs money).** At platform.claude.com: add credits (from $5),
   set a monthly spend limit, create an API key, then `npx wrangler secret put ANTHROPIC_API_KEY`
   and `npm run deploy`. To share the Console: **Settings** → **Members** → **Invite** → role
   **Admin**. Without the checker, unlisted answers wait for a reviewer instead.

6. **Content review** by qualified reviewers, including the 20 answers flagged `?`.

7. **A contact for privacy requests**: the Privacy sheet names none, because none was given. Add
   an email address or page (`src/components/chrome/Sheets.tsx`).

8. **Domain** (optional, costs money; DEPLOYMENT.md §8).

## For the second owner, on their computer

1. Accept the GitHub (and Cloudflare, Anthropic) invitations from the emails.
2. Install Node.js 22 (nodejs.org, LTS), Git, the GitHub CLI (cli.github.com) and Claude Code.
3. Sign in and get the code:
   ```sh
   gh auth login                                  # GitHub.com, HTTPS, log in with a browser
   gh repo clone lrnr2drvr-cpu/ghawwas-al-ilm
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
- Not built: a full Arabic (right-to-left) interface, sync between devices (needs accounts),
  reminders when a new dive opens (needs notifications), and a shared daily score comparison
  (needs scores sent to the server, which players could fake).

## Old copies

`../_flat-copies/` and `../ghawwas-al-ilm.zip` are the material this started from. Everything in
them is in this folder and in the first commit; delete them when you are happy.
