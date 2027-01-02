# Question bank content

These files are the source of the question bank. `npm run bank` turns them into
`src/data/questions.json`, which the game loads, and checks them on the way. The unit tests
check the result again (every alias resolves to its own answer, no accidental shared
spellings, at least 30 distinct answers per question, sources present).

`npm run bank -- --check` checks without writing (the site build runs it first).

**Daily dives are frozen** in `src/data/daily-schedule.json`. After adding or retiring a
question, run `npm run schedule`: days up to today stay exactly as they were, the week after
keeps its questions (a retired one is swapped, and so is one asked less than 30 days before, from two
days after today), and every later day is dealt again from all the
questions in play, with two easy questions, three medium and two hard in each normal dive (by the
`difficulty:` line). `npm run check` fails until you do. If the pull request then waits more than a
week, take main's schedule file and run it again before merging.

- `meta.json`: bank version, review notice and the categories.
- `<category>.txt`: the questions of one category.
- `urdu/<category>.txt`: the Urdu of those questions (see "Urdu" below).
- `retired.json`: questions no longer asked. They stay in the data so the results of dives
  that used them can still be shown.

## Format

```
=== hadith-collections            question id (lowercase, hyphens)
prompt: Name a hadith collection
ar: اذكر كتابًا من كتب الحديث        the prompt in Arabic
difficulty: medium                 easy | medium | hard
source: …                          default source for every answer
note: …                            optional
stopwords: book, kitab, imam        words ignored when matching (titles such as imam, shaykh, الإمام)
strict: yes                        optional: exact spellings only (letter names)
category: books                    optional: overrides the file's category
include: books-hanafi, quran-qurra -al-yazidi
                                   optional: also accept another question's answers
answers:
Sahih al-Bukhari | صحيح البخاري | Bukhari; Sahih Bukhari | note | source | keywords
? Al-Mufhim | المفهم | Mufhim | Check the attribution | Abu al-'Abbas al-Qurtubi
near:
Riyad as-Salihin | An anthology, not … | Riyadh us Saliheen | keywords | the note in Arabic
```

**Answers**, one per line: `text | Arabic | aliases | note | source | keywords`. Trailing
fields can be left out; an empty source means the question's source.

- **Rarity is fixed here, once.** `level: N` lines (N from 1 to 6) split the answers into six
  rarity levels; every answer below a `level:` line has that level until the next one. Level N
  is the grade the answer earns, and it never changes with how players answer:
  1 Layman / العامّي (5 points), 2 Student of Knowledge / طالب العلم (10), 3 Scholar / العالم (25),
  4 Mufti / المفتي (50), 5 Grand Mufti / المفتي العام (75), 6 Shaykh al-Islam / شيخ الإسلام (100).
  Level 1 is what almost anyone would say; level 6 is what only a specialist would think of.
  Within a level, list the better-known answers first.
- **Judging a question.** `node scripts/bank/judge.mjs judgements.json` writes the `level:`
  sections for you. The file maps a question id to `cuts` (the five positions in the current
  order where levels 2 to 6 begin), `set` (an answer's id or exact text and its level, which
  overrides the cuts) and `add` (new answers, one per string:
  `level | text | Arabic | aliases | note | source`). It keeps every existing line as it was and
  skips an added answer that is already there under any spelling. A question without `level:`
  lines still builds, with levels taken from its order, but the build lists it and the unit tests
  fail until it has been judged.
- **Being famous is not the same as being well known as an answer.** Put first what most players
  would type, not what is most important.
- **Aliases** (separated by `;`) are other ways of writing the *same* answer: transliterations,
  kunyas, nisbahs, alternative titles. A different person, book or thing is a separate answer.
- **Keywords** let a description count: groups separated by `;`, words within a group joined
  by `+`, all of a group's words must appear (`black+stone; kiss`).
- A line starting with `?` is **flagged for review**: the entry is plausible but a reviewer
  should check it with particular care (the note says why where it helps).
- `@id` before the text keeps an existing answer id (saved results refer to answer ids).

**Near misses**, one per line: `text | note shown to the player | aliases | keywords | note in Arabic`.
These are plausible wrong answers that get an explanation instead of points. Players who chose Arabic see
the Arabic note. It says what the English note says and no more, and it is written in Arabic script
(a unit test checks the script and the numbers); the aliases and keywords before it may be empty
(`Mother | Say it in Arabic. |  |  | اذكر الكلمة بالعربية.`). A line may leave it out: those
players then see a general Arabic line and the English note, and `npm run bank` lists it. A name that only looks like an answer
("Zambia" beside The Gambia) needs no near miss if it is an answer to another question: the site
build finds those (`src/lib/others.ts`), so they are never taken for a typing slip.

**Books that share a title.** When two or more answers of a book question go by the same title and have
different authors, the bare title is never right: the player is asked for the author, and no try is used.
Nothing has to be marked. The game finds them from the names ("Al-Kafi of Ibn Qudamah", "Al-Kafi of Ibn 'Abd
al-Barr", or the same alias on two books) and from the author in the note ("By Ibn Qudamah (d. 620)"). If a
unit test says an author is missing, add the name to `src/lib/bookAuthors.ts`.

**Includes.** `include: a, b -x -y` adds every answer of questions `a` and `b` (except answers
`x` and `y` of the question just before them) to this question, so a general question ("name a
book of fiqh") accepts everything its narrower questions list ("name a Hanafi book…"). Included
answers keep their own ids and sources and are level 5 or rarer there (an answer the general
question should rank higher must be listed in it), unless a level follows the question's id:
`include: quran-qurra=4` puts every included answer at level 4 exactly; `include: sahabah-aws=own+1`,
for a wider question of the same kind (a Companion from the Ansar, and one from al-Aws), puts
each one level rarer than in its own question, though never at a new level 6, and `=own` leaves
it at the same level; `@answer-id=3` after a question's id puts that one included answer at level 3 (`include: books-hanafi @nur-al-idah=1`).
Includes do not chain.

**Book lists from the catalogues.** The answers to the book questions (books of a school or a
genre, and the books of al-Ghazali, al-Suyuti, Ibn Taymiyyah and Ibn al-Qayyim) were checked
against, and extended from, the catalogue pages of al-Maktaba al-Shamela (`shamela.ws/category/N`,
`shamela.ws/author/N`) and the Turath library (`turath.io/category/N`); each added answer names
the page in its source. The two sites share category numbers: 1 creed, 3 tafsir, 6 hadith
collections, 7 hadith commentaries, 11 usul al-fiqh, 14 to 17 the Hanafi, Maliki, Shafi'i and
Hanbali schools, 18 general fiqh, 23 raqa'iq and manners, 24 sirah, 25 history, 26 biographies,
30 gharib and dictionaries, 31 grammar. Duplicate editions, indexes, theses and studies about a
book were left out. The pages were read through a summarising web tool, so a reviewer should
open the page named in the source before confirming an entry.

**Answers that are not listed.** No list can hold every correct answer, so the game does not
treat the list as the only truth. On the website, an answer that is not listed goes to the answer
checker (`worker/`), which searches the web and either accepts it (with the sources it found),
rules it out (with a reason) or, if it cannot decide, keeps it awaiting review. Its verdicts are
marked as automatic until a reviewer confirms or overturns them on the review page (`/review/`).
Reviewed answers can be exported there and added to these files with
`npm run review:merge -- <exported file>`.

## Urdu

`urdu/<category>.txt` holds the Urdu for the questions in `<category>.txt`, which players who chose
Urdu see. `npm run bank` turns it into `src/data/questions.ur.json`.

```
=== quran-animals                  the question's id
prompt: قرآن میں ذکر کیے گئے کسی جانور کا نام بتائیں
stopwords: جانور                    words ignored when matching, as in the main file
answers:
bee | شہد کی مکھی | مدھ مکھی          answer id | the Urdu shown | other Urdu forms; …
near:
Cat | بلی | بلی کا ذکر حدیث میں ہے، قرآن میں نہیں۔
                                   the near miss's English text | its Urdu; … | the note in Urdu
```

- An **answer id** is its English text in lower-case letters and hyphens (`Surat al-Fil` → `surat-al-fil`), or
  the `@id` in the main file. An answer that an `include:` line borrows takes its Urdu from its own question.
- **Write what an Urdu speaker would say.** People, books and Islamic terms keep their usual Urdu names;
  other answers are translated. Verses, du'as and adhkar stay in Arabic. For a question about Arabic words, give
  the word with its meaning in brackets: `شمس (سورج)`. What is in brackets is shown, not matched.
- **Leave out what the game already accepts**: titles and blessings (حضرت، رضی اللہ عنہ، علیہ السلام), کا/کی/کے, plural
  endings, a closing کرنا or دینا, Arabic keyboard letters (ك ي ة) and missing marks. Prophets are written `حضرت موسیٰؑ`
  and Companions `عمر بن خطابؓ`.
- **One Urdu name, one answer.** A form that is already another answer's name is left out, and a unit test fails if
  an Urdu name counts for the wrong answer.
- **The notes on right answers are in `urdu/notes.txt`**, one line per note: `Lives of the Companions | صحابہ کے حالات`. The
  English is the key, so a note used by many answers is translated once, and a note that is reworded loses its Urdu
  until that is redone. `=` for the Urdu means the answer's Urdu name already says it (`شمس (سورج)`), and no note is
  shown. `@arabic-clothing ` before the English makes the line count for that question only.
- **Sources** need nothing: the game writes verse and hadith numbers in Urdu (`src/i18n/sourceUr.ts`) and leaves books and
  web addresses in English letters, so players can find them.
- **Missing Urdu never fails the check.** `npm run bank` lists what has none; the game shows its English and Arabic.
- **For a reviewer**, `npm run review:export` puts the Urdu beside the English and Arabic in one spreadsheet (near-miss notes too).

Everything here is a draft written with AI assistance. Nothing is marked verified: a
qualified reviewer must check every question, answer, rarity and source before release.
`npm run review:export` produces the review sheet.
