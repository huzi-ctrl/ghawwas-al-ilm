# Ghawwas al-Ilm · غوّاص العلم

*The diver for knowledge.* A single-player game of Islamic knowledge set on a Gulf pearling dhow.
Each dive asks seven questions that have many right answers. You have 3 seconds to read each one
and 25 seconds of breath to answer it. The rarer your correct answer, the higher its grade, and
the deeper the diver sinks. Where the dive ends decides the one pearl you bring up.

- A **daily dive**, numbered, the same seven questions for everyone that day, played once.
- **Practice dives**, as many as you like, from more than 400 questions or from one subject.
- **Challenge links**: send a friend a link to dive the same questions and try to beat your score.
- In **English, Arabic or Urdu**; answers count in any of them.
- Original retro pixel art: the dhow, the diver, six stages of the sea, real Gulf pearl grades.

Putting it online: **[DEPLOYMENT.md](DEPLOYMENT.md)**. Writing questions: **[content/README.md](content/README.md)**.

---

## How a dive plays

1. **Aboard the dhow.** The dive opens at the surface; the diver goes over the side.
2. **Underwater, a question.** 3 seconds to read it, then 25 seconds of breath. Type one answer
   (English, transliteration, Arabic or Urdu), or skip.
3. **The answer is judged.** On the list: accepted at once. Not on the list: on the website it goes
   to the answer checker; it is never marked wrong only for being missing (see below).
4. **Its grade, its points, the descent.** The diver sinks by the answer's points, past real depth
   markers, sea life and stage boundaries; a new stage is announced as the diver enters it.
5. **Six more questions,** from seven different categories.
6. **Surfacing.** The diving report shows the pearl (from the total score), the scholarly rank
   (from the average grade of the answers), the answers by grade, the
   depth, milestones, what each answer was worth and why, and how to dive again.

## Grades, points, the pearl and ranks

**Answer grades** say how rare one answer is:

| Grade | Points | Sinks the diver |
|---|---|---|
| Layman (العامّي) | 5 | 50 m |
| Student of Knowledge (طالب العلم) | 10 | 100 m |
| Scholar (العالم) | 25 | 250 m |
| Mufti (المفتي) | 50 | 500 m |
| Grand Mufti (المفتي العام) | 75 | 750 m |
| Shaykh al-Islam (شيخ الإسلام) | 100 | 1,000 m |

Wrong answers, skips and running out of breath score nothing.

**The pearl** comes from the dive's *total* points: Majhūlah for any points, Badlah from 60,
Qulwah from 150, Jīwan from 250, Dānah from 350 and Durrat al-ʿIlm from 600 (the most is 700).
**The scholarly rank** is the *average grade* of the dive's answers that scored (Layman 1,
Student of Knowledge 2, Scholar 3, Mufti 4, Grand Mufti 5, Shaykh al-Islam 6), rounded to the
nearest title with halves rounding up; misses, skips and answers awaiting review are left out, and
a dive with no scoring answers has no scholarly rank. It shows how rare the answers were, not how
many there were. **The career rank** adds up points across dives (practice
dives count half, up to 150 a day): 0, 300, 1,500, 6,000, 20,000 and 75,000 points. All thresholds are in
`src/config/rules.ts`. The titles are game labels for rarity, not religious qualifications; the
game says so wherever they appear.

**How rarity is decided.** Once, by hand, in the content files: every answer carries a fixed
level from 1 to 6, and level N is grade N (`level:` lines in `content/*.txt`; see
`content/README.md`). The judgement asks how many people would think of that answer: level 1 is
what almost anyone would say, level 6 what only a specialist would. It does not depend on how old
a name is, whether it is Arabic, how many search hits it has or how impressive it sounds, and it
never changes with how players answer: the game records no answer counts and the same answer
always earns the same grade. An answer that the website's answer checker accepts later gets the
level the checker judged once (Grand Mufti by default) and keeps it.

## Depth, stages and the pearl

10 m per point; a dive can reach 7,000 m.

| From | Stage | Pearl brought up |
|---|---|---|
| 0 m | The Shallows · الضحضاح | Majhūlah · مجهولة |
| 600 m | The Pearl Banks · الهيرات | Badlah · البدلة |
| 1,500 m | The Reefs · الشِّعاب | Qulwah · القولوة |
| 2,500 m | The Open Deep · اللُّجّة | Jīwan · الجيون |
| 3,500 m | The Darkness · الظلمات | Dānah · الدانة |
| 6,000 m | The Shoreless Sea · البحر الذي لا ساحل له | Durrat al-ʿIlm · درّة العلم (legendary) |

One pearl per dive, by the deepest stage reached, which the total score decides: the stages
begin at 0, 60, 150, 250, 350 and 600 points (a dive with no points brings up an empty shell). The first five are real grades of Gulf pearl as the pearl merchants named them; Durrat
al-ʿIlm is invented for the game and labelled as such. The depths are a game scale: real Gulf
divers worked about 9–18 m down, and the sea shows real markers (18 m, 90 m, 200 m, 1,000 m,
4,000 m, 6,000 m) with their sources. Pearl grades, pearling terms and tips are sourced in
`src/lib/sea.ts` and `src/data/tips.ts` (Aramco World, al-Ittihad, al-Bayan, Emarat Al Youm, Gulf
News, Al Jazeera, Abu Dhabi Culture, GIA, Britannica, NOAA, UNESCO).

## Judging answers that are not on the list

No list holds every correct answer, so the list is not treated as the whole truth:

1. **Normalise** what was typed: case, punctuation, diacritics, the article (al-, ال), common
   transliteration variants, honorific blessings, a question's own filler words (imam, shaykh).
2. **Match** against the curated answers and their aliases, by exact form, folded spelling,
   descriptive keywords, small typos, and fuller forms of a listed name (a nisba the entry
   mentions, the full title of a listed book).
3. **The archive.** Answers already checked for this question (by the checker or a reviewer) are
   looked up next, so each distinct answer is checked once.
4. **The answer checker** (website only, optional): Claude Haiku 5.5 searches the web and returns
   *correct*, *incorrect* or *uncertain*, with a reason and the sources it found. Only sources that
   actually appeared in its search results are kept; "correct" with no source is treated as
   uncertain. The player's answer is passed as data, never as instructions.
5. **Correctness first, then rarity.** A newly accepted answer starts at level 4 (Grand Mufti) and
   its grade then follows the counts like any other.
6. **Stored, with its status:** *accepted by the checker* or *ruled out by the checker*
   (automatic, shown as such to players), *verified* or *rejected by a reviewer* (final),
   *awaiting review*, or *another spelling of* a listed answer.

If the checker is not set up, cannot be reached or cannot decide, the answer is **awaiting
review**: it scores nothing for now but is never shown as wrong, and the player can try another
answer or keep that one. The breath timer stops while an answer is being checked. Nothing is
marked verified unless a person verified it on the review page (`/review/`). Reviewers can filter
by question, search, decide on many answers at once, and see what the checker has cost; each
decision records who made it.

The review page opens on **Question by question**: each question with its answers, their levels and
what the checker said about players' answers to it. A level can be changed there. For a listed answer
the choice waits in the database until it is merged into `content/` (`npm run review:merge`); for an
answer the checker or a reviewer accepted it counts in the game at once.

## Running it

Requirements: Node.js 22.6 or later (the schedule script runs TypeScript directly).

```sh
npm ci
npm run dev            # the game at http://localhost:3000 (Next.js, for development)
npm run dev:site       # the website as deployed, with its API and a local database, at http://localhost:8787
```

For `dev:site`, create the local database once with `npm run db:migrate:local`. Without an API
key the checker is off; to try it, put `GEMINI_API_KEY=…` (or `ANTHROPIC_API_KEY=…`) in a file named `.dev.vars`
(never commit it).

| Command | What it does |
|---|---|
| `npm run bank` | Builds `src/data/questions.json` from `content/` and checks it |
| `npm run schedule` | Freezes the daily dives in `src/data/daily-schedule.json` (a year ahead; `-- --check` validates it) |
| `npm run check` | Bank and daily schedule up to date, type check, lint, unit tests |
| `npm test` | Unit tests (game logic, scoring, rarity, matching, storage, the API and checker) |
| `npm run test:e2e` | Browser tests of the built website on desktop and phone screens |
| `npm run build:site` | The website: `dist/site` |
| `npm run build:standalone` | A single-file copy: `dist/standalone` (no API; for previews) |
| `npm run deploy` | Build and deploy to Cloudflare (DEPLOYMENT.md) |
| `npm run db:backup` | Save the live database to `backups/` |
| `npm run review:export` | The question bank as a sheet for reviewers |
| `npm run review:merge -- <file>` | Adds answers verified and levels chosen on the review page to `content/` (`--dry-run` to preview) |

## Project layout

```
content/              The question bank source (one file per category) and its guide
src/
  config/rules.ts     Every tunable number: timings, grades, points, thresholds, stages
  lib/                Game logic, no React: game.ts (the dive as a state machine), validation.ts,
                      rarity.ts, grades.ts, scoring.ts, sea.ts (stages and pearls), progression.ts,
                      achievements.ts, storage.ts (saves and backups), remote.ts (the API client)
  data/               questions.json (built), tips.ts (sourced tips and depth markers)
  components/         Screens, the dive world, HUD and reveal, the report, sheets, pixel art
  app/                Next.js routes for development: /, /game, /results
  standalone/main.tsx The website's entry: the same screens, switched in place (#dive, #report)
worker/               The Cloudflare Worker: api.ts (routes), verifier.ts (the checker), migrations/
review-app/           The reviewers' page, served at /review/
scripts/              Bank build, daily schedule, website build, database backup, review export and merge
e2e/                  Playwright tests
```

## Saves and privacy

There are no accounts. Dives, the career rank and settings are saved in the player's browser.
**Settings → Back up your progress** downloads them as a file and restores them elsewhere. Saves
from earlier versions of the game are converted when loaded (internal storage keys keep their
original `islamic-krillion.` prefix for that reason). The server stores the answers typed that are not on
the list, and rate-limit counters keyed by a salted, daily-changing hash of the network address,
never the address itself. Errors the game hits are reported to the Worker's logs (message and page
path only). Visits, plays, and daily dives begun and finished are added up
(`worker/visitors.ts`): each browser says which day of its own tally it is and how many days ago it first and
last played, with no id, and players can switch it off in the Privacy sheet. The in-game **Privacy** sheet (Menu → Privacy) says this to players; keep it true to
the code. A challenge link carries only question ids and a score.

## Content status

More than 400 questions in ten categories (plus the retired ones, kept so old results still display),
most with dozens of accepted answers, and explained near misses. A general question also takes in its
narrower ones' answers. `npm run bank` prints the current totals. Every answer has a source and a rarity level fixed once by hand. The book questions
were checked against and extended from the al-Maktaba al-Shamela and Turath library catalogues.
Twenty entries are flagged for particular care.

**Everything is a draft.** The content was drafted with AI assistance. AI may suggest questions
and answers, but it must not decide whether a religious or historical claim is correct: a
qualified reviewer must check every question, answer, familiarity level and source before the
bank is called verified. `npm run review:export` produces the sheet for that review.

## Credits

The gameplay idea (many right answers, rarer answers score more and sink deeper) is inspired by
rare-answer trivia games such as Krillion. The name, artwork, questions and code are this
project's own; nothing of another game's code or assets is used.

## Licence

The code is under the MIT licence and the question bank (`content/` and the files built from it)
under CC BY-NC-SA 4.0: free to share and adapt for non-commercial use, with credit, under the
same licence. See `LICENSE` and `content/LICENSE.md`.
