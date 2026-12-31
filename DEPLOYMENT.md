# Putting Ghawwas al-Ilm online

This guide takes the game from this folder to a public website, step by step. It assumes no
experience with hosting. Commands are typed in a terminal (Terminal on a Mac, PowerShell or
Windows Terminal on Windows) inside the project folder.

Nothing in this guide spends money unless a step says so. The website and its database run on
Cloudflare's free plan. Two things cost money and are optional: a domain name of your own, and
the answer checker (it uses the Claude API, which has no free tier).

Prices were checked on 14–15 December 2026. Check them again before you pay for anything.

---

## 1. What runs where, and why Cloudflare

| Part | What it is | Where it runs |
|---|---|---|
| The game | Static files: one page, its script and styles, the question bank (`dist/site`) | Cloudflare's network, as static assets of a Worker |
| The API | `worker/`: checks answers that are not on the list and keeps the answer archive | A Cloudflare Worker (`/api/*` only) |
| The database | The answer archive and rate limits | Cloudflare D1 (SQLite) |
| The answer checker | Claude Haiku 5.5 with web search, called by the Worker | Anthropic's Claude API (optional) |

**Why Cloudflare Workers with D1:**

- **Cost.** On the Workers Free plan, requests to static assets are free and unlimited, and the
  Worker itself gets 100,000 requests a day. Only `/api/*` calls run the Worker, so ordinary
  page loads never count. D1's free allowance is 5 GB of storage, 5 million rows read and 100,000
  rows written a day. A game this size should stay inside these for a long time.
- **One place for everything.** The site, the API, the database and the domain (if you buy one
  through Cloudflare) live in one account, with HTTPS done for you.
- **Security.** The Claude API key is a Worker *secret*: it lives only on Cloudflare's servers and
  is never sent to players' browsers.
- **No server to look after.** Nothing to patch or restart; it does not sleep or wake slowly.

Considered and not chosen:

- **Netlify** moved to a credit system in September 2025 (free plan 300 credits a month; a
  production deploy uses 15). It would work, but the free allowance is easier to run out of, and
  it would need a separate database service.
- **Vercel's** free Hobby plan is for personal, non-commercial use only, and also needs a
  separate database.

**Limits to know about on the free plan:** if the Worker passes 100,000 requests in a day, API
calls fail until midnight UTC (the game keeps working; unlisted answers are kept for review
instead of being checked). If D1 passes its daily limits, its queries fail until midnight UTC
in the same way. The paid Workers plan ($5 a month) lifts these limits if you ever need it.

---

## 2. Accounts you need

| Account | Needed for | Cost |
|---|---|---|
| **Cloudflare** (dash.cloudflare.com) | Hosting, database, domain | Free |
| **Anthropic Console** (platform.claude.com) | The answer checker | Pay as you go: no free tier, credits from $5 |
| **GitHub** (github.com) | Optional: keeping the code safe and deploying automatically | Free |

You can launch without the Anthropic account. Without it, answers that are not on the list are
never marked wrong: they are kept, awaiting review, and a reviewer decides on the review page.
The checker can be added later without changing anything else.

On your computer you need **Node.js 22** (nodejs.org, the "LTS" download) and this project
folder.

---

## 3. One-time setup on your computer

```sh
npm ci                 # installs the exact versions in package-lock.json
npm run check          # checks the question bank is up to date, then types, lint and unit tests
npx wrangler login     # opens a browser: sign in to Cloudflare and allow Wrangler
```

`wrangler` is Cloudflare's command-line tool. It is installed with the project, so you always
run it as `npx wrangler …`.

**Shortcut:** `npm run setup:cloudflare` does steps 4, 5 (reviewer token and salt, not the API
key) and 6 in one go, and prints the reviewer token once. It is safe to run again. The steps
below are what it does, for doing them by hand.

---

## 4. Create the database

```sh
npx wrangler d1 create ghawwas-al-ilm
```

It prints a block that includes a line like:

```
"database_id": "0f1e2d3c-4b5a-6978-8091-a2b3c4d5e6f7"
```

Open `wrangler.jsonc`, find `"database_id": "REPLACE_WITH_YOUR_DATABASE_ID"` and put your id
there. Then create the tables:

```sh
npm run db:migrate      # = npx wrangler d1 migrations apply ghawwas-al-ilm --remote
```

Answer `yes` when asked. You only do this once (and again only when a new file appears in
`worker/migrations/`).

---

## 5. Secrets: the reviewer token, the hashing salt and (optionally) the API key

Secrets are typed into Wrangler, which stores them encrypted on Cloudflare. They never go into
`wrangler.jsonc`, the code, GitHub, or the website.

**Reviewer token** (lets you use the review page). Make a long random string:

```sh
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

Copy what it prints, then:

```sh
npx wrangler secret put ADMIN_TOKEN       # paste it when asked
```

Keep a copy in a password manager: you type it on the review page. It must be at least 16
characters; without it the review API is switched off (it answers "not found").

**Hashing salt** (makes the per-player rate limit impossible to reverse into network
addresses). Make another random string the same way, then:

```sh
npx wrangler secret put HASH_SALT
```

**Claude API key** (optional; turns the answer checker on):

1. In the Anthropic Console, add credits under **Billing** (minimum $5). *This spends money:
   only do it when you have decided to.*
2. Under **Limits**, set a monthly spend limit you are comfortable with (for example $10).
3. Make sure web search is allowed for your organisation (Console settings; an admin can switch
   it off).
4. Under **API keys**, create a key named `ghawwas-al-ilm` and copy it (it starts `sk-ant-`).
5. Run:

```sh
npx wrangler secret put ANTHROPIC_API_KEY
```

**Or use Google's Gemini instead** (free tier available). At https://aistudio.google.com, sign in
with a Google account, choose **Get API key** → **Create API key**, then:

```sh
npx wrangler secret put GEMINI_API_KEY
```

With a Gemini key set, the checker uses Gemini (`CHECKER_PROVIDER` picks when both keys are set).

**Free backups** for when Gemini is busy, slow or refuses. Cloudflare Workers AI needs nothing. Two more are used once their
keys are set; both are free and need no card, so do not add one:

1. Groq: sign in at https://console.groq.com, then **API Keys** → **Create API Key**. About 100 checks a day.
2. OpenRouter: sign in at https://openrouter.ai, then **Keys** → **Create Key**, and allow free models in its privacy settings.
   About 50 checks a day.

```sh
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put OPENROUTER_API_KEY
```

On the **free tier** Gemini cannot search the web (Gemini 3 and newer), so it judges from what it
knows: only answers it is sure of are accepted, and the rest wait for a reviewer. Google may use
free-tier requests (the question and the typed answer, nothing about the player) to improve its
products; the privacy sheet says so. On the **paid tier** (turn on billing in AI Studio) requests
are not used that way, and `"CHECKER_SEARCH": "true"` lets it search Google: 5,000 searches a
month are free, then about $14 per 1,000 (prices as of December 2026; check the pricing page).

Whichever checker is used, it grades every answer from 1 (almost anyone) to 6 (specialists only).
An answer it accepts is final: it scores straight away for everyone and is not reviewed (the
owners' decision, 18 December 2026). The answers accepted each day are listed in the nightly
summary email, with a note where one is worth a second look (grade 5–6, not fully sure, or no web
source); a reviewer can still change any of them from the review page's "Accepted" tab. Accepted
answers stay in the database; they are copied into the content files only when an owner asks
(`npm run review:merge`). An answer the checker is unsure of waits for review with its name and
grade filled in. One that waits only because of a glitch (no reply, an unusable reply, a limit)
is checked again every hour, up to three tries, before it is left for a person.

To switch the checker off later without deleting the key, set `"CHECKER_ENABLED": "false"` under
`vars` in `wrangler.jsonc` and deploy again. To remove the key: `npx wrangler secret delete
ANTHROPIC_API_KEY`.

**Site email forwarding** (optional): mail to an address on the domain, such as
`privacy@ghawwas-al-ilm.co.uk`, can reach several people. In Email Routing, verify each person's
address under **Destination addresses**, add a routing rule for the address with the action
**Send to a Worker** → `ghawwas-al-ilm`, then list the people, comma-separated:

```sh
npx wrangler secret put MAIL_FORWARD_TO     # e.g. one@example.com,two@example.com
```

**Settings that are not secret** are in `wrangler.jsonc` under `vars`:

| Setting | Default | Meaning |
|---|---|---|
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | The Gemini model that checks answers (with `GEMINI_API_KEY`) |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.1-flash-lite` | Tried when the main model is busy (503); empty for none |
| `BACKUP_DAILY_LIMIT` | `40` | Most checks a day by the first backup checker, Cloudflare Workers AI; keeps it inside the free allowance; `0` turns it off |
| `BACKUP_MODEL` | `@cf/openai/gpt-oss-120b` | The Workers AI model it uses |
| `GROQ_MODEL`, `OPENROUTER_MODELS` | (see `worker/backup.ts`) | The models of the other two backups; only OpenRouter models ending in `:free` are used |
| `CHECKER_SEARCH` | `false` | `true` lets Gemini search Google (paid tier only for Gemini 3+) |
| `CHECKER_PROVIDER` | (unset) | `gemini` or `anthropic`, when both keys are set; Gemini wins otherwise |
| `CHECKER_MODEL` | `claude-haiku-5-5` | The Claude model that checks answers (with `ANTHROPIC_API_KEY`) |
| `CHECKER_EFFORT` | `low` | How much effort it spends (low keeps it fast and cheap) |
| `CHECKER_DAILY_LIMIT` | `500` | Most checks per day for the whole site: the hard cap on daily cost |
| `CHECKER_PER_IP_HOURLY` | `60` | Most checks per hour from one network address |
| `SUBMIT_PER_IP_HOURLY` | `120` | Most unlisted answers one network address may send per hour, checked or not (keeps the archive and D1's daily writes from being flooded; extra answers stay on the player's device and are sent later) |
| `ROOM_SUBMIT_PER_IP_HOURLY` | `300` | Most new answers one network address may add per hour in Halaqa rooms (not set in `wrangler.jsonc`: the default is in the code) |

---

## 6. Build and deploy

```sh
npm run deploy          # = npm run build:site && npx wrangler deploy
```

The build checks the question bank, writes the site to `dist/site`, and Wrangler uploads it with
the Worker. The first deploy prints your address:

```
https://ghawwas-al-ilm.<your-subdomain>.workers.dev
```

That address works straight away, over HTTPS, at no cost. You can launch on it and add a domain
later.

**Build settings, if a service asks for them** (for example Cloudflare's Git integration,
"Workers Builds"): Node version `22`, install command `npm ci`, build command
`npm run build:site`, deploy command `npx wrangler deploy`, root directory: the project folder.

---

## 7. Check that it works

1. Open the address. The title screen shows the oyster emblem and **Begin descent**.
2. Open `/api/health` on the same address. You should see
   `{"ok":true,"checker":true,"database":true,"review":true}`.
   `checker` is `false` if you did not add the API key; `review` is `false` without
   `ADMIN_TOKEN`.
3. Play a practice dive. Give one answer that is certainly not on the list (for example a real but
   obscure fiqh book). With the checker on, it is checked (the reveal says "Checked
   automatically with a web search (AI)" and lists sources); with it off, it is kept "Awaiting
   review" and not counted as wrong.
4. Open `/review/`, paste your reviewer token, and look under **Awaiting review** or **Accepted
   by the checker**. Verify or reject the answer you just gave.
5. In the Anthropic Console, **Usage** shows the cost of that check.

Before the first public launch, also run the full test suite on your computer:

```sh
npm run check
npx playwright install chromium    # once
npm run test:e2e                   # plays the game in a real browser, on desktop and phone sizes
```

---

## 8. A domain of your own (optional, costs money)

**Availability checked on 14 December 2026** (registry lookups; check again before buying,
because domains are registered all the time):

| Domain | Status then |
|---|---|
| ghawwas.com | Taken (registered 2021, expires 2028) |
| ghawwasalilm.com | Looked free |
| ghawwas-al-ilm.com | Looked free |
| ghawwasilm.com | Looked free |
| ghawwas-al-ilm.co.uk | Could not be checked from here: check it at a registrar |

**Prices (estimates, not confirmed quotes):** Cloudflare Registrar sells domains at cost, with no
mark-up; third-party price trackers listed about $10.11–$10.46 a year for `.com` and about $5.30
a year for `.co.uk` in December 2026. The registrar shows the exact price before you pay.

My suggestion is **ghawwasalilm.com** (easiest to say and type; no hyphens to forget), with
**ghawwas-al-ilm.com** as a second choice. Buying it is your decision and your payment.

**To buy and connect in one go (Cloudflare):**

1. In the Cloudflare dashboard, go to **Workers & Pages** and open the `ghawwas-al-ilm` Worker.
2. Open its **Domains** tab (or **Settings → Domains & Routes**).
3. Choose to buy a new domain, search for the name, and follow the steps. *This is the step that
   costs money.* Cloudflare connects it to the Worker for you.

**If you bought the domain elsewhere:** add it to Cloudflare first (dashboard → **Add a domain**,
Free plan, then change the domain's nameservers at your registrar to the two Cloudflare shows
you; this can take a few hours). Then in the Worker: **Settings → Domains & Routes → Add →
Custom Domain**, type `ghawwasalilm.com`, **Add Custom Domain**. Do the same for
`www.ghawwasalilm.com` if you want that to work too.

**HTTPS** is automatic: Cloudflare issues and renews the certificate for a custom domain. There
is nothing to install.

---

## 9. Updating the game

```sh
# edit questions in content/*.txt, or code in src/ and worker/
npm run bank            # rebuild the question bank from content/
npm run check           # bank, types, lint, unit tests
npm run deploy
```

A deploy replaces the site in a few seconds; players' saved progress is not touched (it lives in
their browsers). If a new migration file was added in `worker/migrations/`, run
`npm run db:migrate` before deploying. (`0002_reviewed_by.sql` adds who made each review decision:
run it before deploying a version that has it.)

**The daily schedule.** Each day's questions are frozen in `src/data/daily-schedule.json`, so
editing the bank never changes a scheduled dive. Newly dealt days run from the easiest question to the
hardest. `npm run check` fails if a day still to come
uses a retired question or repeats one within 30 days, if a day more than a week ahead does not have two easy
questions and at most two hard ones, or if fewer than 14 days are left; it warns under 60. Run
`npm run schedule` after retiring a question and every few months to extend it, then deploy.

To roll back a bad deploy: dashboard → the Worker → **Deployments**, pick the previous version,
**Rollback** (or `npx wrangler rollback`).

Reviewed answers from the review page (**Download reviewed answers**) are added to the content
files with `npm run review:merge -- reviewed-answers-<date>.json` (add `--dry-run` first to see
what would change), then `npm run bank`. Each answer goes in at the rarity its reviewer gave it;
answers already listed under any spelling are skipped.

The same file holds the **levels chosen on the review page** (Question by question) for answers on a
question's list. The merge moves each answer to its chosen level, unless its level in the content
files has changed since the choice: those are listed and left alone. It also warns about questions in
today's or tomorrow's daily dive, because a level counts as soon as it is deployed: deploy after that
dive. Run `npm run schedule` as well as `npm run bank` afterwards.

**Errors in players' browsers** are written to the Worker's logs (dashboard → the Worker →
**Logs**, or `npx wrangler tail`), as lines with `"kind":"client-error"`: the message, the stack,
the page's path and the browser. Nothing the player typed is included.

---

## 9a. Locking the review page with Cloudflare Access (recommended, free)

The review page needs the reviewer token, which every reviewer shares. Cloudflare Access (part
of Cloudflare Zero Trust, free for up to 50 users) adds a sign-in in front of it, so only people
you name can even reach it, and each decision is recorded under their address.

1. Dashboard → **Zero Trust** → **Access** → **Applications** → **Add an application** →
   **Self-hosted**.
2. Name it `Ghawwas review`. Add two paths on your site's address: `review/*` and `api/admin/*`.
3. Add a policy: **Allow**, **Include → Emails**, and list each reviewer's email address.
4. Save. Opening `/review/` now asks for a one-time code sent to the reviewer's email.

The token is still needed after signing in. With Access in place, the review page records the
signed-in address with each decision; without it, the name the reviewer types is recorded.

---

## 10. Backing up the database

The database holds the answer archive (every unlisted answer, the checker's verdicts and your
reviews), daily visitor and player counts, and short-lived rate-limit counters. It holds no answer counts: rarity is fixed in the
content files and does not change with play.

- **Automatic:** D1's Time Travel lets you restore the database to any minute in the last 7 days
  on the free plan (30 days on the paid plan). To restore:
  `npx wrangler d1 time-travel restore ghawwas-al-ilm --timestamp=2026-12-20T09:00:00Z`.
  Restoring overwrites the database, so make a backup file first.
- **A backup file you keep:** `npm run db:backup` writes
  `backups/ghawwas-al-ilm-<date>.sql` (an SQL file of everything). Do this before migrations, and
  every so often. Keep these files out of public places: they contain the answers players typed.
- **Restore from a file into a new database:** `npx wrangler d1 create ghawwas-al-ilm-restored`
  then `npx wrangler d1 execute ghawwas-al-ilm-restored --remote --file=backups/<file>.sql`, and
  point `database_id` in `wrangler.jsonc` at it.

## 11. Keeping players' progress

There are no accounts. Each player's dives, career rank and settings are saved in their own
browser for the address they play on. That means:

- **Keep the address.** If you move the game to a new domain, players on the old address will not
  see their progress on the new one. If you do move, keep the old address working for a while and
  tell players to use **Settings → Back up your progress → Download backup** there, then
  **Restore from a file** on the new address.
- Clearing browser data, or playing in a private window, loses that browser's progress unless the
  player downloaded a backup.
- The saved format is versioned and read forward: older saves (including those from the earlier
  six-tier version of the game) are converted when the new version loads them.

---

## Who does what

**Your tasks** (they need your accounts, your payment details or your decision):

1. Create the Cloudflare account and run `npx wrangler login` (section 3).
2. Decide whether to use the answer checker. If yes: create the Anthropic account, add credits,
   set a spend limit, create the key (section 5). *Costs money.*
3. Decide on a domain and buy it if you want one (section 8). *Costs money.*
4. Paste the secrets when Wrangler asks (section 5). Keep the reviewer token safe.
5. Review answers on `/review/` from time to time, and have the question bank checked by
   qualified reviewers before calling it verified.

**Already done in the project** (no action needed): the Worker and its API, the database
schema and migration, the deployment configuration (`wrangler.jsonc`), security headers, the
build scripts, the review page, rate limits and the daily cap, tests.

**Steps anyone can run once your accounts exist** (I can do these with you): sections 4, 6, 7, 9
and 10.

---

## Costs at a glance

**Confirmed prices** (from the providers' pricing pages, 14–15 December 2026):

| Item | Price |
|---|---|
| Cloudflare Workers Free plan | $0: 100,000 Worker requests a day, 10 ms CPU per request; static asset requests free and unlimited |
| Cloudflare D1 on the free plan | $0: 5 GB storage, 5 million rows read and 100,000 rows written a day |
| Cloudflare Workers Paid plan (only if you outgrow the free one) | $5 a month, including 10 million requests; then $0.30 per million |
| Claude API | No free tier; credits from $5 |
| Claude Haiku 5.5 (prompts up to 100,000 tokens) | $0.10 per million input tokens, $0.50 per million output tokens |
| Claude web search | $10 per 1,000 searches, plus the search results as input tokens |
| Gemini 3.5 Flash-Lite, the checker in use (23 December 2026) | Free tier; paid: $0.30 per million input tokens, $2.50 per million output tokens; Google Search $14 per 1,000 after 5,000 free a month |

**Estimates** (my arithmetic, not quotes):

| Item | Estimate |
|---|---|
| One answer check (1–2 searches, roughly 10,000–20,000 input tokens) | about $0.011–0.023 |
| Most the checker can cost in a day at the default cap of 100 checks | about $2.30 |
| A realistic month for a small game (most unlisted answers are already in the archive after a few weeks) | a few dollars or less |
| `.com` domain through Cloudflare Registrar | about $10–11 a year |
| `.co.uk` domain | about $5–6 a year |

Each distinct answer to a question is checked once and then kept in the archive, so the same
answer from another player costs nothing. Lower `CHECKER_DAILY_LIMIT` to spend less; the Anthropic
Console spend limit is a second safety net.
