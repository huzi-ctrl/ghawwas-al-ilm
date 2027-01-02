# Changelog

## 2 January 2027: 19 new easy questions, so each comes back about every 64 days

**Merge after #84, by 9 January.** No dive before 10 January changes. If it waits longer, run `npm run schedule` again.

- 128 easy questions are in play (109 before), so a normal dive's easy questions usually come back after 64 days (54 before), and
  after 53 at the soonest. 559 questions are in play.
- 19 new questions with 989 answers in English, Arabic and Urdu. Qur'an: `quran-fatihah-kursi-words`, `quran-maryam`, `quran-luqman-hujurat`.
  Hadith: `hadith-famous-lists`. Prophets: `prophets-daily-life`, `prophets-childhood`. Companions: `sahabah-abu-bakr-umar-uthman`,
  `sahabah-ali-fatimah-family`. Scholars: `scholars-speakers`, `scholars-birth-countries`. Fiqh: `fiqh-adhan-congregation`, `fiqh-halal-check`.
  History: `history-jerusalem`, `history-independence`, `history-modern-leaders`. Books: `books-mushaf`. Arabic:
  `arabic-adhan-tashahhud-words`, `arabic-nationalities`. Geography: `geography-big-cities`.
- Verses and hadiths were read at their numbers; people, places and dates were looked up on their Wikipedia pages, and words in Wiktionary.
  Answers that could only be given from general knowledge say "Check in:".
- `scholars-speakers` lists people because they are known for talks, not as approval of every view, and `fiqh-halal-check` says what people
  check, not what is halal; each question's note says so.

## 1 January 2027: 13 new questions, and 11 more answers on two scholars' books

**Merge by 8 January.** No dive before 9 January changes. If it waits longer, run `npm run schedule` again.

- 13 new questions with 737 answers in English, Arabic and Urdu; 540 questions are in play. Qur'an: `quran-anam` (Surat al-An'am, by verse). Hadith:
  `hadith-grave` (dying, the funeral and the grave), `hadith-last-day` (the Day of Resurrection). Prophets: `prophets-food` (what the Prophet ﷺ
  ate, drank or praised). History: `history-britain`, `history-america`. Arabic: `arabic-capitals`, `arabic-government-words`,
  `arabic-portuguese-words`, `arabic-bosnian-words`. Geography: `geography-cairo`, `geography-damascus`, `geography-spain-arabic-names`.
- `prophets-food` takes the place of the retired `hadith-prophet-foods`, which had 16 answers; each of its 36 has its own hadith.
- More answers: `books-nawawi` (+7) and `books-ali-qari` (+4). Four of al-Nawawi's books that said "Check in:" now name the page of
  al-Sakhawi's life of him that lists them.
- Every hadith was read at its number, and a hadith graded weak was left out. Places, people and capitals were looked up on
  their Wikipedia pages, and words in Wiktionary.

## 1 January 2027: the hourly rechecks and the nightly email work again

- The hourly job that asks the checker again about saved answers failed on every run (all 175 in the week to 1 January, by the logs): its
  query used a text pattern longer than Cloudflare's database allows (50 bytes). The nightly summary email is sent by the same
  job after the rechecks, so it was not sent either. Both now work, and a failed recheck no longer stops the email.
- About 120 answers saved since 23 December are checked again, up to 30 an hour, once this is live.
- The review page's search had the same limit for long words, Arabic ones above all; it no longer does.
- The test database now refuses such patterns too, so the tests would catch this.

## 31 December 2026: the answer checker works from everywhere, and has backups

- **Refused by location:** some players in the UAE reach Cloudflare in Hong Kong, where Google does not offer Gemini, so all their checks
  failed ("User location is not supported", 25 and 31 December). Calls to Gemini now go through a small Durable Object that always
  runs in the EU (`worker/relay.ts`, binding `CHECKER_RELAY`), wherever the player is.
- **Google busy or slow:** a Gemini model that is busy, or has not answered in 6.5 seconds, is followed by the next: 3.5 Flash-Lite, 3.1 Flash-Lite, then
  3.5 Flash (each has its own free daily limit). If none answers within 12 seconds, two free backups running Google's open model
  Gemma 4 are asked (`worker/backup.ts`): Cloudflare Workers AI (binding `AI`, no key), then OpenRouter (secret `OPENROUTER_API_KEY`, free models only;
  skipped until an owner adds the key, see DEPLOYMENT.md). Nothing here costs money: `BACKUP_DAILY_LIMIT` (100 checks a day) keeps Workers AI inside
  its free allowance, and OpenRouter refuses calls past its own. If a backup is unsure, or all fail, the answer is saved and Gemini
  is asked again within the hour, as before.
- **Every country:** players in Afghanistan, China, Hong Kong, Iran, Russia and Syria, where Google does not offer Gemini, are answered by the backups.
- A backup's verdicts count at once, but are **flagged on the review page** for a person to confirm, because its accuracy on this
  game's questions has not been measured.
- The privacy sheet names the backups, in all three languages. No database migration is needed.

## 1 January 2027: #69, #71, #72, #73, #74 and #75 joined, three entries left out

- The six pull requests go live together; each has its own heading below. #76 follows on its own.
- Three of the new answers did not fit their question and are left out: Shu'ayb al-Arna'ut in `scholars-anatolia-balkans` (born in Damascus),
  Yasin al-Fadani in `scholars-southeast-asia` (born in Makkah, where he taught), and the Khyber Pass in `geography-afghanistan` (it is in
  Pakistan).

## 1 January 2027: the disliked prayer question says what it accepts

**Merge on 2 January (UK time) or later:** `fiqh-prayer-disliked` is in the dive of 1 January.

- It asked only for a "place, time or situation", but its list also has things done in the prayer, like reciting Qur'an in bowing. It now also asks
  for "something disliked or forbidden during prayer", in English, Arabic and Urdu (an owner's call). No answer, level or dive changed.

## 31 December 2026: 19 new questions, and 34 more answers for four short ones

**Merge after #69 and #71, by 7 January.** No dive before 8 January changes. If it waits longer, run `npm run schedule` again.

- 19 new questions with 1,086 answers in English, Arabic and Urdu; 527 questions are in play. Qur'an: `quran-nisa`, `quran-nur`, `quran-ahzab`,
  `quran-tawbah`, `quran-araf` (each surah's people, things and rules, by verse), `quran-manners` (al-Nawawi's *al-Tibyan*). Hadith: `hadith-dreams`.
  Prophets: `prophets-names`. Books: `books-four-imams`, `books-six-imams`, `books-ali-qari`. Arabic: `arabic-french-words`, `arabic-bengali-words`,
  `arabic-somali-words`, `arabic-dates` (dates and the palm), `arabic-months`. Geography: `geography-afghanistan`, `geography-sudan-horn`,
  `geography-west-mosques`.
- More answers: `hadith-qudsi` (+10, now also outside the forty of sunnah.com), `hadith-angels` (+8), `hadith-shaytan` (+6), `history-sailors` (+10).
- Sources were opened and read: the verses and hadith themselves, al-Shamela, Wiktionary's etymologies and Wikipedia's lists and pages.
- For a reviewer: `prophets-names` takes people whose prophethood scholars differ on (like al-Khidr, Luqman and Maryam) or know only from the histories, and `books-four-imams` takes
  books only attributed to an imam; the notes say so. The Arabic spelling of some date varieties and of mosques in the West is ours.
- All twelve Islamic months are level 1 in `arabic-months` (an owner's call).
- Ahmadi mosques are left out of `geography-west-mosques`, and so is the Nation of Islam's.

## 31 December 2026: the story of Musa retired

- `prophets-musa-story` ("Name a person, place, thing or event from the story of Musa (Moses) in the Qur'an") is no longer asked (an owner's
  call). It was in dive 17 (30 December, normal and easy), which stays as it was and still shows its results.
- The later days that had it are dealt again (`npm run schedule`); dives up to 7 January are unchanged. 509 questions are in play.

## 30 December 2026: the animals question retired, Donkeys added

- `quran-animals` ("Name an animal mentioned in the Qur'an") is no longer asked (an owner's call): too few of its answers are rare.
  508 questions are in play. Past dives that used it still show their results. It was next due on 30 January, so no normal dive
  before 8 January changes; the later days are dealt again without it (`npm run schedule`).
- `quran-creation-signs` ("Name something in the natural world…") has *Donkeys* at level 1 (an owner's call; Qur'an 16:8). It had counted as Mule.

## 30 December 2026: wrong Urdu words that counted as right answers

**Merge after #69, and not on 30 December (UK time).**

- The Urdu of the other questions was checked, and 45 wrong Urdu forms were removed (an owner's call). Most came from translating an English
  word on its own: the "calf" of the leg had become بچھڑا (the animal), and "Drinking", a good manner, also took شراب پینا (drinking alcohol).
- 14 right forms were added: فطرہ، سنگساری، ڈکیتی، دلالی، تثنیہ، واحد، حمل، مفقود، مسافت، جامعہ اشرفیہ (it was taken for a school in Damascus),
  راستہ دکھانے والا (the guide of the Hijrah), and صواع (the king's cup) in three questions, where سواع, an idol's name, stood before.
- Shown to players: Shaddah is now تشدید and the citron of the parable ترنج; the notes of Muqasah and Khiyar al-ghabn are clearer.
- English forms removed for the same reason: "Ankles" (Heel), "Mudd" (Sa' measure in `hadith-household`), "Donkey" (Mule), "Poisoned sheep"
  (Ajwah against poison), "Hantam", "Muzaffat" and "Naqir" (Gourd vessel), "Jilbab" (Headscarf).
- The matcher ignores حضرت and ؑ, so حضرت ہارونؑ still counts for Harun al-Rashid through his short name ہارون (likewise صالح and سارہ).
- ? Left as they were, to check with an Urdu reader: مکئی (Millet), کرمان (Karaman), سارس (Stork), جوئیں and پسو (Tick), مخنث (Khuntha),
  ہوکنا (the wolf's howl). Not every Urdu note has been read.

## 30 December 2026: the Urdu of the tajwid question, and real sources for eleven answers

**Merge after #69, and not on 30 December (UK time):** `quran-tajwid` is in that day's dive. No answer, level or dive changed.

- Eleven answers said "Verified by Claude (for the owners)" in the note players see. That is gone (an owner's call), and each now has a
  source that was opened and read. Notes that said more than their source were reworded (Mawsim, Dars-e-Tirmidhi, Lahn, Raad al-Kurdi,
  Abdul Rahman al-Ossi, Abdulwadud Haneef).
- The Urdu of `quran-tajwid` was checked against Urdu tajwid books (*Jamal al-Qur'an*, *Mu'allim al-Tajwid*, *Kamal al-Furqan*).
  ادغام بالغنہ (with ghunnah) was taken for the idgham *without* ghunnah; it now counts for the right one. Twelve more names used in those
  books are accepted, and fourteen Urdu notes are clearer. *Waqf lazim* now says why the stop is needed, in English too.
- ? Not found in the pages read, so left as they were: مد بدل، مد صلہ، مدِ عوض، مدِ فرق، قلقلہ کبریٰ، قلقلہ صغریٰ، نقل.
## 1 January 2027: new levels for 13 Hanbali books

- An owner's call, the same in every question that lists them: *Masa'il al-Imam Ahmad* goes from 4 to 3 (`books-hanbali`, `books-fiqh`,
  `books-century-3`, `books-four-imams`). The versions of Abu Dawud and of Ahmad's son 'Abdullah go from 5 to 4 (the first three).
- *Al-Jami'* of al-Khallal goes from 6 to 2 (`books-hanbali`, `books-fiqh`, `books-century-4`), as serious Hanbali students know it. That leaves
  *al-Shafi* of Ghulam al-Khallal as the only level 6 answer in `books-hanbali`.
- Ibn Qudamah's fiqh books: *al-Mughni* is level 1, and *'Umdat al-Fiqh* (was 1), *al-Muqni'*, *al-Kafi* (both were 3) and *'Umdat al-Hazim*
  (was 5) are level 2. His books on other subjects keep their levels.
- *Al-Insaf* of al-Mardawi goes to level 2, as a common reference for students (was 3 in `books-hanbali` and `books-fiqh`, 4 in `books-century-9`).
- *Al-Iqna'* of al-Hajjawi, *Muntaha al-Iradat* and al-Buhuti's commentary on it go to level 2 (were 3 or 4).

## 1 January 2027: real sources for 104 later books

- *I'la' al-Sunan*, *Bahishti Zewar*, *Safinat al-Naja* and *al-Yaqut al-Nafis* cited reference works written before the books existed. Each now names
  a page that was opened and read, in the seven questions that used the old sources. Only sources change: no answer, level or dive does.
- So do 100 more books by authors who died after 1067 AH, which cited *Kashf al-Zunun* (its author died that year) or a general list. Most now name
  the book's own page on al-Maktaba al-Shamela; the rest a dictionary of authors, an encyclopedia or a library record that names the book.
- Shaltut's fatwas are now shown as *Al-Fatawa of Shaltut*, the printed title; *al-Fatawa al-Shar'iyyah* is still accepted.

**Do not deploy on 5, 9, 13, 15 or 16 January (UK time):** a question with a new level is in the dive of each of those days.

## 31 December 2026: 19 saved answers rejected, Ibn al-Qayyim added to the scientists

- Migration `0011_reject_outdated_answers.sql` rejects answers the checker had accepted before the broad questions were made clearer
  (an owner's decision). Hadith: 'Ata' ibn Yasar, 'A'ishah, Ibn Mas'ud, Abu Hanifah. Persia: al-Shafi'i, Abu Hanifah, al-Quduri. Science:
  al-Suyuti, Ibn Taymiyyah, Fatima al-Fihri. Served the Prophet ﷺ: Mus'ab, Ibn 'Abbas, Ka'b ibn Malik, Mariyah, Thuwaybah. Books: al-Fiqh al-Muyassar, The
  Ideal Muslim, "al-Nasikh wal-Mansukh". Subcontinent: Mufti Menk. No code changes; a reviewer can reopen any of them.
- Ibn al-Qayyim is now listed in `history-scientists` at level 5 (an owner's call): he wrote on medicine, *al-Tibb al-Nabawi*.
- **Deploy on 31 December or later:** the science question is in the dive of 30 December.
## 31 December 2026: Zahid al-Kawthari to level 2, no working notes shown to players

**Merge and deploy from 1 January (UK time), not on 31 December:** "Name a Hanafi scholar" is in the dive of 31 December (dive 18).

- Zahid al-Kawthari goes from level 5 to 2 in "Name a Hanafi scholar" (`scholars-hanafi`), and in the question on scholars who died after
  1900 (`scholars-modern`) (an owner's call: level 2 at most). Neither question is due again before late February.
- The source line of `scholars-hanafi` no longer shows players how the levels were set; it names the two books only. The rule is kept as
  a comment in `content/scholars.txt`.
- Two other working notes are gone from what players see (an owner's call): "read through a summarising tool" in the sources of `hadith-qudsi`,
  `books-bayhaqi-khatib` and `geography-al-aqsa`, now a comment for reviewers in the content files, and "Verified by the owners" on *At-Taghut*.
  The "Verified by Claude" notes go with #71.
## 31 December 2026: the Islamic months at level 1

- In "Name a day, night, month, hour or season mentioned in the hadith" (`hadith-numbers-times`), every Islamic month listed is now
  level 1 (an owner's call). Muharram, Dhu al-Hijjah and Sha'ban were 2, Rajab and Safar 3, Dhu al-Qa'dah and Jumada 4.
- *Shawwal* is its own answer (Sahih Muslim 1423); it used to count as "Six days of Shawwal", which stays at 3. *Rabi' al-Awwal* is
  added (Sahih al-Bukhari 3906). *Jumada* also accepts Jumada al-Akhirah, the one meant in Sahih al-Bukhari 3197.
- *Rabi' al-Akhir* is not listed there: no hadith naming it was found.
- In "Name a word for a time in Arabic" (`arabic-time-words`) all twelve months are level 1 too. Muharram was 2 and the other ten 3.

## 30 December 2026: Lahn jaliyy to level 2

- In "Name a rule or term of tajwid" (`quran-tajwid`), *Lahn jaliyy* is now a listed answer at level 2 (an owner's call). The answer checker had
  given it level 4; a listed answer comes before the checker's saved verdicts. It was a spelling of *Lahn*, which stays at level 3.
  Its note says it is a major mistake that can void the salah when it changes the meaning.
- The question is in today's dive (dive 17), so this is one more reason to deploy on 31 December or later. It is next asked in dive 105.

## 1 January 2027: Abu Dumayrah, not Abu Damrah

- The Prophet's ﷺ freedman أبو ضميرة is now spelled *Abu Dumayrah*, and *Abu Damrah* no longer counts for him (an owner's call). This is in
  `sahabah-freed`, `sahabah-kunyas` and `sahabah-titles`. His level (6) and his answer id (`abu-damrah`) stay, so saved results still work.
- In `sahabah-freed`, *Abu Damrah* is now a near miss that gives the right name. In the other two it goes to the answer checker, because
  Abu Damrah ibn al-'Is (أبو ضمرة) is a different man in the books of Companions; a note tells the checker not to mix them up.

## 30 December 2026: two questions retired, common phrases and the chapters of al-Shama'il

- `arabic-islamic-phrases` ("Name a common Islamic phrase in Arabic") and `hadith-shamail-chapters` ("Name a chapter of al-Tirmidhi's
  al-Shama'il") are no longer asked (an owner's call): there is no fair way to say which answers are rare. One chapter is as easy to think
  of as another (food, drink), and nearly every phrase is known to any Muslim. 486 questions are in play.
- Past dives that used them, dive 16 (29 December) included, stay as they were and still show their results. No dive before 7 January
  changes; the later days are dealt again without them (`npm run schedule`).

## 29 December 2026: 24 new questions, and more answers to six short ones

**Merge after #68, from 1 to 5 January (UK time).** Not on 31 December: `sahabah-freed`, which grew, is in dive 18 that day.
After 5 January, run `npm run schedule` again first. No game code, existing answer or level changed.

- **24 new questions, 1,388 answers**, each in English, Arabic and Urdu:
  - Qur'an: words whose root comes only once (`quran-once-words`), Surat Al 'Imran, Surat al-Ma'idah, Surat al-Isra'.
  - Hadith: the angels, Shaytan, the Dajjal and the signs near him.
  - Prophets and fiqh: the lives of the Mothers of the Believers; words of Islamic finance.
  - Scholars: of Anatolia and the Balkans, of Southeast Asia, grand muftis since 1850, titles of honour.
  - Books and history: books of travel and lands; mosque builders, sailors, the Ka'bah, rulers who were killed.
  - Arabic: rain and wind, love and longing, Swahili words and Persian words from Arabic.
  - Geography: UNESCO sites, Istanbul.
- **54 more answers to six questions:** `sahabah-uhud-martyrs` 46 to 64, `sahabah-freed` 49 to 60, `books-albani` 49 to 59,
  `scholars-tariqas` 45 to 54, `quran-animals` 35 to 38, `books-ibn-rajab` 46 to 49.
- **Every new answer has been looked up** (the page, entry or, for some Southeast Asian scholars, the paper's abstract) and carries its source; none of them says "Check in:" any more. Sources: the Qur'an text and the
  Quranic Arabic Corpus; the hadith collections, by number; Ibn Hisham, Zad al-Ma'ad, Ibn Kathir, al-Zirikli's al-A'lam, Lisan al-'Arab, Fiqh al-Lughah
  and Rawdat al-Muhibbin on Shamela; the TDV İslâm Ansiklopedisi; journal papers; English Wikipedia for modern people, places and dates;
  Wiktionary, the World Loanword Database and Baldi (2011) for the Swahili and Persian words.
- **Corrected while checking**, among others: Ibn Battutah's death (779 AH), al-Kafiyaji's home (Saruhan), Husein Djozo (scholar, not mufti),
  Kavazović (2012-2026), the spelling of Swahili *marahaba* and *shemali*.
- **Levels decided by Mahmood** in `prophets-mothers-of-believers-story`: every wife, Mariyah, Abu Bakr, 'Umar and Abu Sufyan are level 1;
  Zayd ibn Harithah, the Battle of the Camel, the verse of hijab and the lost necklace are level 2. Keep them.
- **Flagged "?":** one answer, "Imam al-Mufassirin: al-Tabari" in `scholars-titles` (no old book found yet that gives him this exact title).
- **Daily dives** up to 5 January (dive 23) are unchanged; later days were dealt again with the new questions in.

## 27 December 2026: the same answer treated alike in every question

An owner asked for a check of answers that do not agree when the same thing is asked in more than one question. This was
pull request #59 and is now part of #68, an owner's choice of 29 December.

**Merge and deploy with the rest of #68: 31 December or 1 January (UK time), soon after midnight.** Levels apply as soon
as they are live, and every day's dives ask a few of the questions changed here, so a deploy in the middle of a day would score that day's
players differently. Dives up to 5 January are unchanged. After 5 January, run `npm run schedule` again first.

- **Levels:** about 830 answers move to an easier level and about 100, all of them books, to a harder one (below). A famous answer is level 1 wherever the same kind of thing is
  asked for, and a more general question is at most one level harder than a narrower one. Larger gaps stay only where the questions ask
  about different things. An owner will review the list, so some may move again.
- **Commentaries, by how likely a player is to name them** (an owner's rule, approved 29 December): all 186 commentaries on fiqh books and 327
  others (hadith, tafsir, 'aqidah, usul, grammar) were scored on whether the title is studied, known outside its own madhhab or subject,
  explains a famous book, or comes with a famous author. *Radd al-Muhtar*, *al-Mughni*, *al-Majmu'* and *Sharh al-'Aqa'id al-Nasafiyyah* are
  now 2. Books known mainly inside one madhhab, such as *al-Bahr al-Ra'iq* and *Fath al-Mu'in*, are 3. A general question may be one level
  harder, and a question on the author's own books may be easier. *Mukhtasar al-Karkhi* goes from 6 to 3, because al-Quduri explained it.
  This replaces the levels from the curriculum audit of 21 December. The game does not record which listed answers players give, so no level rests on that.
- **Nine commentaries an owner set (29 December), the same in every question that lists them:** *Sabil al-Falah*, *al-Tadhhib*, *al-Siraj
  al-Wahhaj* and *Ashal al-Madarik* go from 2 to 3, *Hidayat al-Raghib* from 5 to 3, and *al-Nafi' al-Kabir*, *Jawahir al-Durar* and
  *Fath al-Jawad* from 5 to 4. *Durar al-Hukkam* of Molla Khusraw stays at 3. The aim is how likely a player from any madhhab is to name the
  title, not how important the book is.
- **One lost book goes up:** *al-Muntaqa* of al-Hakim al-Shahid, a lost book, is now 6 in `books-hanafi` and `books-fiqh`, so that the Hanafi
  question keeps a level 6 answer.
- **Six books in `books-maliki`** an owner approved: *Mukhtasar Khalil*, *al-Risalah* of Ibn Abi Zayd and *al-Sharh al-Saghir* are now 1;
  *al-Sharh al-Kabir* of al-Dardir, *Hashiyat al-Dusuqi* and *Hashiyat al-'Adawi* are now 2. *Al-Muwatta'* is 1 in `books-fiqh` too.
- **Names:** about 400 names that one question accepted and another refused now count in both, and so do about 1,800 short Arabic names
  (عمر, ابن عباس). Names that credited the wrong person or thing are fixed.
- **Checker (`src/lib/validation.ts`):** a leading ابن, أبو, أبي, بنت or عبد no longer counts towards the typos allowed, as was already so in
  Latin letters. "أبو بكرة" is no longer taken for a slip of "أبو بكر".
- **Missing answers:** 202 books and 212 scholars and Companions that one question had and another lacked, each with Arabic, Urdu, a level
  and a source.
- **Facts that disagreed:** Khalid ibn Qays and the *Mufradat* were listed twice and are joined; the Great Mosque of Kairouan is no longer
  confused with the Mosque of Sidi Okba in Algeria; the deaths of Ibn Sallam al-Jumahi and al-Nu'man ibn Bashir now read the same everywhere;
  *al-Majmu'* is no longer called a mukhtasar; and "Name a scholar who died ..." for the second century now says "by 200 AH".
- **For a reviewer:** whether al-Dahhak ibn Qays, al-Nu'man ibn Bashir and Sulayman ibn Surad count as martyrs; whether Umm 'Amir and Asma'
  bint Yazid are one woman; whether Sawdah and Umm Habibah belong among the first Muslims. The new Urdu has not been checked by an Urdu reader.

## 29 December 2026: ten waiting pull requests joined into one

**Merge and deploy on 31 December or 1 January (UK time), soon after midnight if possible.** Not on 29 December (al-Qa'nabi's question is
in dive 16), 30 December (`history-scientists` is in dive 17) or 2 January (`quran-named-verses` is in dive 20). After 5 January, run
`npm run schedule` again first.

- **Pull requests #57, #58, #59, #60, #61, #62, #64, #65, #66 and #67** conflicted with each other. They are merged here together, with the
  conflicts resolved. Their own sections are below; where a section gives another merge order or day, this one replaces it.
- **Where #57 and #64 gave an answer different levels, #64's stands**, as the later one: six answers of `fiqh-haram-things` (envy, making statues,
  swearing by other than Allah, intercourse in menstruation, fasting on Eid, marriage in the 'iddah) and Safinah in `sahabah-served-the-prophet`.
- **Then moved to level 1**, an owner's call of 29 December: swearing by other than Allah, intercourse in menstruation and fasting on Eid (`fiqh-haram-things`).
  Wisal fasting moves from 6 to 2, also an owner's call: the hadith collections treat it as a topic of its own under fasting.
- **Two kunyas in `sahabah-titles`** (Umm Ma'bad, Abu Lubabah) are level 4, not 6: #64 borrows them from `sahabah-kunyas`, where #57 moved them.
- **Daily dives:** those up to 5 January (dive 23) are unchanged; later days were dealt again from all the questions, so the mix of two easy,
  three medium and two hard begins with dive 24 (6 January).
- **Not included:** #31 (changes asked for).

## 27 December 2026: every daily dive has two easy questions and at most two hard ones

- **From dive 24 (6 January)** a normal daily dive has two easy questions, then three medium, then two hard, by the `difficulty:` line in
  the content files (an owner's call). Before, about 1 dive in 5 had no easy question and 1 in 2 had three or more hard ones. Every question
  is still asked within the year, and a dive still has seven categories. Dives up to 5 January and practice are unchanged.
- **Easy questions come back sooner:** each about every 48 days (38 at the soonest) where it was about 64 (57 at the soonest), because there are
  only 96 of them. Hard ones rest longer, about 82 days. Medium ones stay at about 65 (52 at the soonest). New easy questions lengthen the wait.
- The mix is `DAILY_MIX` in `src/lib/dailyDeal.ts`. `npm run check` fails if a day more than a week ahead does not have it.
- **When merging with other changes to the questions:** whichever goes in second takes main's `src/data/daily-schedule.json` and runs
  `npm run schedule` again. Deploy by 3 January; later than that, do the same first.

## 29 December 2026: nothing jumps between a question and its answer (phones)

From an owner's screen recording on an iPhone. No question, answer or level changed.

- **As the answer shows with the keyboard open**, the screen unfolds in the same moment and "Dive on" is brought into view once. It used
  to unfold a moment after the keyboard had gone, which pushed "Dive on" under Safari's bar.
- **As the answer box opens**, the page no longer jumps: the diver's log keeps its room while hidden, the countdown and the breath take
  the same height, and the extra smooth scroll on focus is gone.
- **On reaching a new stage**, the banner sits over the header for its few seconds, not over the question; the header keeps one line, so
  the card stays put. On narrow phones the header leaves out the stage's Arabic name where it does not fit (the banner still shows it).
- **As Safari's bars come and go**, the card stays where it is (`svh` instead of `dvh`), and the question keeps one text size throughout.
- The speaker button is there from the start instead of coming a moment later and pushing "Dive on" down.

## 29 December 2026: a simpler language page

- **The first-visit language page is now only three buttons**: English, العربية, اردو. The title and the explanation in three languages are
  gone (an owner's call). Screen readers still hear "Choose your language". Settings still explains what the language changes.

## 27 December 2026: new players are offered easy mode

- After choosing a language on the first visit, a new player is asked once how to start: **Easy mode** or **Normal mode**, each with a
  line saying what it means. Until now easy mode was only a switch in Settings, and had 6 finished daily dives since 18 December.
- **Players from before are not asked and keep their mode.** Someone who opens a friend's challenge or a Halaqa room is asked only when
  they are back on the boat. The switch in Settings stays.
- The Arabic and Urdu lines were written with AI and have not been read by an Arabic or Urdu reader.

## 27 December 2026: the review page, question by question

- **The review page (`/review/`) opens on one question at a time**, with Previous and Next, a search, and filters by category and by
  what needs attention. Each question shows its answers grouped by level, in English, Arabic and Urdu, with their sources and the wrong
  answers ruled out, and the answers players gave that the answer checker judged. The old lists are under "Players' answers".
- **Levels can be changed there.** For an answer on the list, the choice is saved and marked "Waiting to be added to the game": the game,
  today's dive included, does not change until the choices are downloaded ("Download reviewed answers and levels"), merged with
  `npm run review:merge` and deployed. For an answer the checker or a reviewer accepted, the new level counts at once, as before.
- The page warns when a question has no level 1 or no level 6 answer, or when level 6 has too many (the rule `npm run bank` uses).
- **Database migration `0009_level_changes.sql`** (one new table, nothing existing changes). The deploy workflow applies it.

## 29 December 2026: al-Qa'nabi to level 3

- **"Name a student of one of the four imams"** (`scholars-students-of-the-imams`) and **"Name a great scholar of hadith"**
  (`scholars-muhaddithun`): al-Qa'nabi moves from level 5 to 3. **"Name a narrator found in the chains of the six books"**
  (`hadith-chain-narrators`): from 4 to 3. All an owner's call. He stays at 3 among al-Bukhari's teachers and at 5 in
  `scholars-died-3` and `scholars-nisbahs`.
- **Deploy on 30 December or later** (UK time): the first question is in dive 16 (29 December), and levels apply to a dive as soon as
  they are live. None of the three is in another dive before February 2027.

## 28 December 2026: twelve broad questions made clearer

**Deploy on 29 December, or from 31 December (UK time)**: `history-scientists` is in dive 17 (30 December). All are an owner's calls. Each
question has a new wording in the three languages and a `note:` with the same limit for the answer checker. No Arabic or Urdu reader has
checked them.

- **Persia, Khurasan, Central Asia** (`scholars-persia-central-asia`): "who lived or taught in". Ibn Abi Dawud added (4): born in Sijistan
  and taught there (*Lisan al-Mizan* 4/490).
- **Indian subcontinent** (`scholars-subcontinent`): "born or lived in". Abu Turab al-Zahiri added (5).
- **Titles of the Companions** (`sahabah-titles`): a kunya counts, so it takes the 116 answers of `sahabah-kunyas` at their levels there. Abu
  Bakr and Abu Hurayrah are level 1.
- **Sciences of the Qur'an** (`quran-ulum-terms`): terms shared with usul al-fiqh count; *mutlaq* or *muqayyad* alone is enough.
- **Offices and institutions** (`history-institutions`): "government office or public institution", with two examples.
- **Classic Islamic books** (`scholars-classic-books`): written before 1800. 19 later books are out, among them *al-Rahiq al-Makhtum*, *Hisn
  al-Muslim*, *Fiqh al-Sunnah*, *Radd al-Muhtar* and *Ruh al-Ma'ani*. *Al-Bahr al-Madid* is out because its author finished it in 1221 AH (1806).
- **Spirituality and character** (`books-spirituality`): written before 1800, and hadith books on the subject count. *Riyad al-Salihin* (1),
  *al-Adab al-Mufrad* (2) and Ibn 'Ata'illah's *Taj al-'Arus* (5) added; *Fada'il-e-A'mal* and *Nasa'ih al-'Ibad* are out.
- **Science and travel** (`history-scientists`) and **tazkiyah** (`scholars-sufis`): the person must be known for that.
- **Who served the Prophet ﷺ** (`sahabah-served-the-prophet`): now only his servants (khadim), from the chapter on them in *Subul al-Huda wa
  al-Rashad* (11/414-417): 37 answers, 20 of them new. His scribes, envoys, guards and freedmen are all still in `prophets-scribes-staff`.
- **Something forbidden** (`fiqh-haram-things`): a more specific type of a sin counts as the sin itself. Zina with a relative and marrying a
  mahram are *Adultery* (1), cheating in weights and hiding defects are *Cheating*, cursing parents is *Disrespecting parents*, starving a
  cat is *Torturing animals*; those five are no longer answers of their own. Acts with their own ruling stay. The wording is unchanged.
  Level 1 is now everything a normal person with little knowledge of Islam would know is haram, including whatever is wrong by common
  ethics (58 of the 89 answers). The other 31 are spread again over levels 2 to 6, with level 6 the smallest group (4).
- **Poets** (`arabic-poets`): "a poet, or a scholar known for a poem, in Arabic (a poem is verse with a metre)". Modern free verse and teaching
  poems count. Ibn Abi Dawud added (4) for his *Ha'iyyah*.
- **To check:** *Iqaz al-Himam* and *al-Tafsir al-Mazhari* (authors died 1809 and 1810; were they finished before 1800?), and Arbad among
  the servants (a weak report).
- `npm run schedule` was run: easy dives change from 5 January, the others from 8 February.

## 28 December 2026: "a scholar of hadith" no longer means any narrator

**Deploy on 29 December or later (UK time)**: the question is in dive 15 (28 December).

- `scholars-muhaddithun` now asks **"Name a scholar famous for collecting, grading or teaching hadith"**, where it said "a great scholar
  of hadith (muhaddith)" (an owner's call). The checker had taken one narrator of the Tabi'un ('Ata' ibn Yasar) and refused another
  (Muhammad ibn al-Munkadir), because the old words did not say whether narrators count.
- **The answer checker is told the same**, in the question's `note:`: having narrated hadith is not enough. Narrators have
  `hadith-early-narrators` and `hadith-chain-narrators`.
- The listed answers and their levels are unchanged, and so are the dives. No Arabic or Urdu reader has checked the new wording.
- **Verdicts already saved are not changed by this.** 'Ata' ibn Yasar, 'A'ishah, Ibn Mas'ud and others stay accepted on this question
  until someone rejects them on the review page.

## 27 December 2026: 27 more questions, and 123 answers for nine short ones

**Merge after pull request #57**, on which this is built. Daily dives up to 3 January are the same as before; the new questions are dealt
into the days after that. Do not deploy on 2 January itself: that day asks "Name a verse … known by its own name", which grows here. If it waits longer, take main's `src/data/daily-schedule.json` and run `npm run schedule` again first.

- **25 new questions**, each with 40 to 133 answers, an Arabic and an Urdu prompt, Urdu answers and a level for every answer:
  - Qur'an: words some scholars traced to other languages, pairs named side by side, stories, and things named in Surat al-Nahl.
  - Fiqh: stations of the heart in *Madarij al-Salikin*, the sins in al-Dhahabi's *al-Kaba'ir*, and al-Bayhaqi's branches of faith.
  - Hadith and books: chapters of *Riyad al-Salihin*, the forty books of the *Ihya'*, books by al-Albani and by Ibn 'Uthaymin.
  - Scholars: Shaykhs al-Azhar, Ottoman Shaykhs al-Islam, imams of al-Masjid al-Haram since 1924, winners of the King Faisal Prize for
    Service to Islam, and Sufi orders named after a teacher.
  - History and geography: people who embraced Islam, city gates, and gates of the two Holy Mosques.
  - Arabic: modern things, shapes and mathematics, sports and games, metals and gems, and Arabic words in Malay and in Turkish.
- **Two retired questions are back**, now with enough answers: Companions martyred at Uhud (46) and Companions known for the Qur'an (36).
  Hafsah was a near miss in the second; she is now an answer, because Abu 'Ubayd counts her among the reciters (al-Suyuti, *al-Itqan*, type 20).
- **123 answers added** to nine of the questions with the fewest: named verses, named hadith, kinds of hadith book, calligraphy, books by
  al-Ghazali and by al-Nawawi, materials in the Qur'an, Companions called 'Abdullah, and money.
- **Chapters of *Riyad al-Salihin*:** each level is how unlikely someone is to give that chapter as an answer, as an owner asked on
  29 December. 18 of the 83 were moved for that.
- **A test was put right:** "asks every question once before any comes back" cut its list in the middle of a dive, so it failed when a
  category's size was not a round number of dives. It now counts whole dives. The game code is unchanged.
- **For a reviewer:** the levels, the Urdu (no Urdu reader has checked it), and every answer whose source begins "Check in:", which rests on
  general knowledge and names the book to look in.

## 27 December 2026: do players come back?

- **The owners can now see, by the day people first played, how many came back** the next day, on day 3, on day 7 and on any of the
  first 7 days; how many came back after missing a day or more; how many have not played since each day; and how many **daily dives
  were begun and finished** (easy mode apart). On the review page ("Do players come back?", "Daily dives begun and finished"), with
  the main figures in the nightly email.
- **Still no player id.** The browser keeps its own first and last day of play and sends only how many days ago they were. The site adds
  each number to a separate total (`play_returns`, `dive_counts`), so one player's days cannot be followed. The ICO's guidance lets a
  site count its use without a consent pop-up only if it does not track individual visitors, explains itself and offers a way out.
- **New: "Count my visits"**, an off switch in the Privacy sheet, for that last point. Off deletes the browser's tally and sends nothing.
  The privacy text says all this in the three languages; no Arabic or Urdu reader has checked the new wording.
- **From the day this goes live**, not before: people who first played earlier are not in the return figures, and day 7 needs eight
  days. "Play" is any dive or a Halaqa. These are browsers, not people.
- **New migration `0010_retention.sql`** (the deploy workflow applies it; 0009 is in pull request #60, and either may go first).

## 26 December 2026: 490 levels put right, 57 famous books added, nine double entries joined

**Merge and deploy on 28 December or later (UK time).** Dives of 26 and 27 December ask questions changed here, and levels apply as
soon as they are live. Every day of the week after asks some too, so deploy soon after midnight UK time if you can. If it waits past
2 January, take main's `src/data/daily-schedule.json` and run `npm run schedule` again first.

- **Levels:** the changes of two levels or more from a check of every answer (one reader's judgements, applied at an owner's request):
  490 of 502. Most answers were marked too rare: 449 move to an easier level, 41 to a rarer one. The one-level changes are not applied,
  except two that keep a level 6 answer in a question that would have lost its only one ("Hearing a dog bark at night", al-Mutalammis).
- **Left as they were:** Ibn Taymiyyah in `scholars-tazkiyah-authors`, Abul Kalam Azad, 'Umar al-Mukhtar (two questions), Dhu al-Faqar,
  and the seven entries of scholars whose level pull request #31 changes: Shabbir Ahmad 'Uthmani, Zakariyya Kandhlawi (two questions),
  Husayn Ahmad Madani, Mahmud al-Hasan Deobandi, Rahmatullah Kairanawi and Rafi' 'Uthmani. The Barelvi entries are untouched.
- **Borrowed answers** (`include:` lines) keep the level they had in the question that borrows them, unless the check named them there.
  Four are now listed in the wider question itself (`mufti`, `muhr`, `layth`, `the-family-of-imran`), as `content/README.md` asks.
- **57 famous books** that the ten "book by century" questions did not list, from Sahih al-Bukhari to Fiqh al-Zakah. Each has Arabic,
  Urdu, a level and a source, and its author and death year were checked against al-Maktaba al-Shamela or Wikipedia. The levels
  follow the same books in other questions; *Sharh Mushkil al-Athar*, *Nasb al-Rayah*, *al-Hisn al-Hasin* and *Kashf al-Khafa'* are new to the game.
- **Nine double entries joined:** the same man was listed twice in one question. The easier level stays, and every spelling of both is accepted.
- **Five answers an owner graded on 27 December:** *Sahib al-Na'layn* (from 6) and the new *Sahib al-Wisadah* and *Ibn Umm
  'Abd* are level 3 in "Name a title or nickname (laqab) by which a Companion was known"; all three are 'Abdullah ibn Mas'ud (Sahih al-Bukhari
  3761 and 3762). *Istifham* moves from 5 to 2 in `arabic-balaghah`. *Al-Muwatta'* moves from 3 to 1 in
  `books-maliki` only.
- **Daily dives:** those up to 2 January are unchanged. "Name a famous Muslim military commander" now has enough well-known answers for easy mode, so
  the later days were dealt again.
- **For a reviewer:** the levels, and the Urdu of the new books, which no Urdu reader has checked.

## 26 December 2026: levels of hadith terms

In "Name a term used to classify or grade a hadith" (`hadith-terms`), all levels here are an owner's call:

- **Moved:** *Ma'ruf* from level 6 to 4, *Mudabbaj* from 5 to 4, *Musalsal* from 5 to 2, *Muttafiq and muftariq* from 5 to 4.
  *Mu'talif and mukhtalif* (4) and *al-Mazid fi muttasil al-asanid* (5) were already at the level asked for.
- **New answers**, each checked in *Nukhbat al-Fikar*: *al-Akabir 'an al-asaghir* (2), *al-Aba' 'an al-abna'* (2), *al-Sabiq wa
  al-lahiq* (6) and *Mutashabih* (5). No Urdu reader has checked their Urdu.
- **Deploy on 27 December or later**: the question is in dive 13 (26 December), and levels apply to a dive as soon as they are live.
  It is next asked in a daily dive on 13 March 2027 (dive 90).

## 26 December 2026: questions repeat far less

**Merge and deploy this before 28 December (UK time)**, because it changes the dives of 28 to 30 December. If that day has passed, take
main's `src/data/daily-schedule.json` and run `npm run schedule` again first.

- **Practice** asks every question once before any comes back, then the one asked longest ago. The browser remembers each question shown in
  any dive (daily, practice, replay, challenge, Halaqa); until now practice only avoided the last practice dive and today's daily dive.
  Dives already saved on the device count too. The privacy sheet says so in the three languages.
- **Daily dives:** the days dealt from 3 January wait at least 57 days before a question comes back, where it was 42 (easy mode: 42, where
  it was 18). A category now comes round by its share of the questions, so the 17 easy book questions are not used up in 24 days.
- **28 to 30 December:** 4 questions of the normal dives and 14 of the easy ones had been asked days before. They are swapped for
  questions not asked yet. The dives up to 27 December, and every other question of the week after, are unchanged.
- **Questions that nearly ask the same thing** ("a food or drink in the Qur'an", "a plant, food or drink in the Qur'an") are kept at least
  10 days apart in daily dives where possible, and out of the same or the next few practice dives. They are told by their answers: 60% of the shorter list
  is also in the other (`src/lib/lookalikes.ts`).
- `npm run check` now fails if a daily dive from two days ahead repeats a question within 30 days.

## 26 December 2026: Hanafi scholars from Kata'ib A'lam al-Akhyar

"Name a Hanafi scholar" (`scholars-hanafi`) grows from 523 to **603 answers**, from al-Kafawi's *Kata'ib A'lam al-Akhyar* (Istanbul:
Maktabat al-Irshad, 2017; shamela.ws/book/30081). No game code changed, and every answer that was there keeps its id.

- **How they were chosen:** all 714 numbered biographies (nos. 95 to 809) were opened and compared with the answers already there.
  80 scholars are new: 78 with a biography of their own, Fatima al-Samarqandi (in her father's biography) and al-Kafawi himself (from
  the editors' introduction). Each has Arabic, Urdu, a level, and the volume, page and Shamela page of the source.
- **Levels of the new scholars:** 5 at level 3 (on Wikipedia's List of Hanafis), 13 at level 4 (an entry in *al-A'lam*), 53 at level 5,
  9 at level 6.
- **Level 6 is now the hardest to get:** 11 answers in this question, where it had 111. It is only for a scholar with no death year and
  no works who was found in at most two biographical dictionaries. Of the scholars already there, 99 moved from level 6 to 5 (a death
  year, works, or three or more dictionaries) and 10 from level 6 to 4 (they have an entry in *al-A'lam*, such as 'Isa ibn Aban and
  al-Hakim al-Shahid). The levels these scholars have in other questions did not change.
- **Left out:** founders of other schools, Shafi'is, and about 120 Sufi shaykhs of the book whom neither the book, *al-A'lam* nor
  Wikipedia's list calls Hanafi.
- **More spellings** for 38 scholars who were already there.
- **One name corrected:** "Ahmad ibn 'Amr al-Bajali" was a misprint for Asad ibn 'Amr al-Bajali, the student of Abu Hanifah (same id,
  same level).
- **For a qualified reviewer:** six new answers are marked `?` with what to check (who he is, his school, or a misprinted nisba). The
  Urdu has not been read by an Urdu reader.

## 25 December 2026: old Urdu is not kept after an update

- A phone that opened the site in the middle of an update could be given the old Urdu file under the new address and keep it for up to
  a year. Browsers now keep that file for ten minutes, then only ask whether it has changed, as they do for `questions.json`.
- The README no longer gives old totals (211 questions, 7,457 answers).
- The test that tries every answer's own name has more time, as the bank keeps growing.
- *Matn Abi Shuja'* is out of the fifth-century books question again. Its author died after 500 AH, so it belongs only in the sixth-century one.

## 25 December 2026: near-miss notes in Arabic

- **Players who chose Arabic now read, in Arabic, why a near miss is not an answer**: in the notice after a wrong answer, on the reveal,
  in the results and in the Halaqa room. Before, they saw one general Arabic line and the English note. English and Urdu are unchanged.
- The Arabic is the last field of a `near:` line: `text | note | aliases | keywords | note in Arabic` (see `content/README.md`). A line
  without it works as before, and `npm run bank` lists it. `npm run review:export` has a new `note_arabic` column, for a reviewer.
- 722 of the 723 near misses in play have one, and so do the 91 of the two retired questions that past dives still use. No English note
  changed. The one without is `Barelvi` in `fiqh-madhhabs`: the Barelvi entries are left alone for now.
- The Arabic was written with AI and **no Arabic reader has checked it**. A unit test checks that each note is in Arabic script and has
  the same numbers as the English.
- Fixed on the way: `cleanArabicText` threw away any Arabic explanation with a Hijri year in it (`463 هـ`), because the stretch mark in
  `هـ` is not counted as an Arabic letter. The answer checker's Arabic reasons with such a year are now shown too.

## 25 December 2026: daily dives go from easy to hard

- From dive 20 (2 January), the seven questions of a daily dive are asked from the easiest to the hardest (an owner's call), in easy
  mode too. Every day keeps the same seven questions; only their order changes. Dives up to 1 January stay exactly as they were.
- The order comes from the `difficulty:` line in the content files, then from how many well-known answers (levels 1 and 2) a question
  has (`easierFirst` in `src/lib/dailyDeal.ts`). `npm run schedule` applies it to the days it deals.

## 25 December 2026: the names of Allah question retired

- `quran-names-of-allah` ("Name one of the names of Allah") is no longer asked (an owner's call). Past dives that used it still show
  their results, and today's dive is unchanged. 461 questions are in play.
- Shah 'Abd al-Rahim Dihlawi moves from level 4 to 3 in `scholars-subcontinent` (an owner's call).
- `scholars-subcontinent` gains 24 scholars who worked on the *Fatawa 'Alamgiri*, moved here from pull request #31 (now with Urdu). All
  are at level 4 (Mufti; an owner's call): a mufti who studies the book would know who worked on it. Checked for that pull request
  against *Nuzhat al-Khawatir* and the lists published by Bayyinat (Banuri Town) and al-Da'i (Deoband).

## 25 December 2026: more answers for 422 of the 462 questions

The bank grows from 30,122 answers to **43,190** (65 to 93 a question). Every new answer has Arabic, Urdu and a level. No game code
changed, and every answer that was there before keeps its id and its level (compared by program).

- **Where they come from:** about 10,400 were written for this update. The rest are answers one question now borrows from another
  (`include:` in the content files), so that "Name a Companion of al-Aws" and "Name a Companion of the Ansar" accept the same people.
- **40 questions did not grow, most because the list is complete:** the letters of the alphabet, the names of Allah, the ten readers,
  Makki and Madani surahs, the chapters of the hadith books, Nawawi's Forty, the members of the OIC, the caliphs and sultans, the
  lands of the Ottomans, the delegations. A few are long already or need a careful reader first (`sahabah-occasions`,
  `scholars-hanafi`, `hadith-numbers`).
- **Checked by program:** every verse (wording and number) and nearly every hadith reference (the text of each was printed and read);
  death years of scholars against *al-A'lam*, *Siyar A'lam al-Nubala'* and *Taqrib al-Tahdhib*; Companions against *al-Isabah*;
  those who served the Prophet ﷺ against *Zad al-Ma'ad*; the books of Ibn Abi al-Dunya, Ibn Hazm, al-Bayhaqi and al-Khatib against
  the lists in *Siyar A'lam al-Nubala'*; the "firsts" against *al-Awa'il* and *al-A'lam*. No two answers of a question share a spelling
  that was not shared before.
- **Not opened for each answer, so worth a reviewer's eye:** place names and their notes, definitions of fiqh terms, the maxims of the
  *Majallah*, dates of battles, treaties and dynasties, authors of later fiqh books, and the levels, which are judgements. The Urdu has
  not been read by an Urdu reader.
- **Left alone:** the Barelvi entries (see the open pull request on them); *Fatawa Ridawiyyah* was not added for the same reason.
- `questions.json` is now about 11.4 MB (2.0 MB compressed, 1.3 MB before). Browsers keep it and only ask whether it changed.

## 25 December 2026: 30 new questions, and Urdu for the weekly ones

**30 new questions with 1,566 answers**, each in English, Arabic and Urdu, with a level and a source for every answer. They join
the daily dives from 2 January; the days before keep their questions.

- **Qur'an:** Madani surahs (the ones scholars differ over are the rarest, as in "Name a Makki surah"), other names of the surahs
  (from *al-Itqan*, type 17), questions asked in the Qur'an, translators of the Qur'an.
- **Hadith:** things the Prophet ﷺ sought refuge from, his comparisons, what a hadith calls the best, numbers in famous hadith.
- **Companions and prophets:** Companions with a chapter of praise in al-Bukhari or Muslim, those alive after 60 AH, and the
  Prophet's ﷺ letters.
- **Fiqh:** matters on which the four schools differ (each answer gives every school's view in short), numbers that matter in fiqh.
- **Scholars:** the blind, those jailed or killed for their stand, families of scholars, poets of Persian, Urdu, Turkish and others.
- **Books:** collections of fatwas, Islamic books since 1900, books of the subcontinent.
- **Arabic:** names of the lion, birds, countries, fruit and spices, Urdu words from Arabic, pronouns.
- **History and geography:** people who were first to do something, Arabia before Islam, currencies, old names of cities.

**How they were checked.** By program against the texts: every verse and hadith reference (wording and number), the names of the
surahs and the disputed surahs (*al-Itqan*, *Zad al-Masir*), the "firsts" (*al-Awa'il* of al-'Askari), the letters (Ibn Sa'd), the
blind (*Nakt al-Himyan*), the death years of the Companions (*Taqrib al-Tahdhib*) and the lion and bird names (*Lisan al-'Arab*).
Translators were compared with the lists of Tanzil and the King Fahd Complex. The rest (schools' differences, books, poets, currencies)
rests on the standard works named as sources and **should be read by a reviewer**.

**The weekly update below now has its Urdu**: 21 questions and 1,124 answers. `fiqh-siyar` no longer prints one of its answers.

## 25 December 2026: weekly content update (18 new questions, 3 back from retirement, 1,072 answers)

- **18 new questions, 952 answers** (content files only; no game code changed):
  - Hadith: `hadith-shamail-chapters` (the chapters of al-Tirmidhi's al-Shama'il, 56),
    `hadith-adab-mufrad-books` (57) and `hadith-mishkat-books` (30), from the sunnah.com indexes;
    `hadith-qudsi` (the Forty Hadith Qudsi of sunnah.com/qudsi40, by words or theme, 40).
  - Qur'an: `quran-called-upon` (who or what is called on with "O…", 62) and `quran-hour-events`
    (what happens when the Hour comes, 60). Every verse was looked up in the quran-json package.
  - Arabic: `arabic-star-names` (stars with Arabic names, 87, from Wikipedia's List of Arabic star
    names) and `arabic-spanish-loanwords` (78, from Wikipedia's list in Influence of Arabic on Spanish).
  - Books: `books-bayhaqi-khatib` (52, from the Shamela author pages 74 and 246).
  - Fiqh: `fiqh-oaths-vows` (47), `fiqh-siyar` (jihad, treaties and relations with other states, 45),
    `fiqh-waqf-wills-gifts` (36).
  - Scholars: `scholars-died-12` (died 1100–1300 AH, 60), `scholars-teachers-of-the-imams` (59).
  - History: `history-libraries` (41), `history-science-books` (53). Places: `geography-al-aqsa`
    (gates, domes, minarets and other landmarks of the sanctuary, 45). Prophets: `prophets-isra-miraj` (44).
- **Back from retirement, with more answers** (old answer ids kept): `arabic-colours` 20 → 43,
  `geography-mountains` 16 → 31, `scholars-women` 15 → 35. Their old tiers became levels as before,
  except that the best-known answers moved to level 1, which every question needs.
- **Grown** (62 answers): `scholars-hanbali` 34 → 58, `arabic-prosody` 35 → 61 (terms of rhyme and
  the changes to the feet), `fiqh-voluntary-prayers` 34 → 42, `fiqh-measures` 34 → 38. Existing
  answers and levels unchanged.
- **Flagged "?" for a reviewer** (8): books 25 and 26 of Mishkat al-Masabih (not on sunnah.com's
  index), Bab al-Tawbah, two reports of the Isra' whose grading should be checked (the hairdresser of
  Pharaoh's daughter; the angels' advice on cupping), Jabal Thawr of Madinah, Asma' bint Asad ibn
  al-Furat, and Salat al-Zawal. `hadith-mishkat-books` and `geography-mountains` would go under 30
  without their flagged answers.
- References marked "Check in" name a standard work to check; they have not been opened for each
  answer. Web pages were read through a summarising tool; parts of the Al-Aqsa page and hadith 21–40
  of the qudsi page were read only as summaries.
- The daily dives are dealt again to include them (`npm run schedule`). No new migration.

## 25 December 2026: every answer read again, and the rarity levels

All 27,241 answers of the 411 questions were read in English and Arabic, and compared by program with the texts they come
from: the Qur'an, the hadith collections, the books on the Companions (*al-Isabah*, *Usd al-Ghabah*, *al-Isti'ab*), *al-A'lam*
and the catalogues of books. No verse or hadith reference was wrong. What was wrong:

**Answers taken out or put right**

- Al-Husayn ibn 'Ali had the Arabic name of a Bey of Tunis in the Umayyad question.
- "Name a book written before about 300 AH" accepted Martin Lings' life of the Prophet ﷺ (1983). Akmal al-Din al-Babarti died
  in 786 AH, not 686. *Matn Abi Shuja'* is a sixth-century book, and Ma'ruf al-Karkhi (d. 200) not a third-century scholar.
- Companions: 'Imran ibn Husayn was not at Hudaybiyah (he accepted Islam the year after), and al-Hutay'ah, Abu Dhu'ayb al-Hudhali
  and Badhan are not counted as Companions. Umm Kulthum bint Abi Bakr was born after the Prophet ﷺ died. Each now has a note.
- **Countries with a Muslim minority of 100,000**, checked against Pew's figures for 2020 (November 2026): Brazil, Venezuela,
  Mexico, Vietnam, Zimbabwe, Trinidad and Suriname have fewer, Eritrea and Guinea-Bissau have a Muslim majority, and Hong Kong
  and Réunion are not countries. Each has a note.
- Hadith: safe travel is from San'a' to Hadramawt (al-Bukhari 3612), not from Yemen to Makkah; "Nahr Kirman" is Khuz and Kirman
  (3590); "Rebel ruler" is the unjust ruler. "Hafiyy" (19:47) is said of Allah, so it is no longer a quality of a prophet.
- Names and meanings: Sheer khurma was called Payesh (which is kheer); Dayfa Khatun, Huyayy ibn Jariyah, *Bushra al-Karim* and
  others were misspelt; the one-eyed animal was "blind"; three Arabic words meant something else (النهي عن المعروف, الوحدة, الموظ).
- **"Name a commentary" did not know *Fath al-Bari***, nor *al-Mughni*, *Fath al-Qadir* and over 200 more. It does now.
- "Titles with something of the sea, sky, gardens or treasure" took al-Sama' (listening) for the sky. The question on titles that
  promise a guide now also says "foundation" and "path", which is what many of its answers mean.

**A wrong answer could count as a right one**

- **A name typed exactly right is no longer taken for a misspelling of another.** "Zambia" counted as The Gambia (50 points),
  "Uthman ibn Affan" as 'Uthman ibn Abi al-'As (75) and "al-Tabari" as al-Tabarsi (100). The site build now lists, for each
  question, the names in the rest of the bank that could be mistaken for one of its answers (`src/lib/others.ts`); such an answer
  goes to the answer checker like any other that is not listed. Real slips ("Gambya") still count. The question's own words are
  no slip either: "Qur'an" counted as marjan (coral, 50 points).
- "His son" in the story of Ibrahim counted as the sun, and "sheep" as "ship": plain English words keep their spelling.
- Five answers were found by one loose word: "Hudaybiyah" alone was a miracle worth 100 points, "tablets" the table from heaven.
- A singular counted as its plural ("hadith" for *ahadith*).
- **A word copied from the question never pays more than level 2**: قفال, *'arud* and *ijazah* are printed in their questions, some
  Arabic questions printed an answer, and "Miftah" or "Talkhis" alone counted as a whole book title. A new test keeps it so.

**In Urdu**

- The Urdu of every answer was compared with its English and Arabic. 17 names said something else: the tiger was a lion (ببر شیر),
  the stork a crane, millet was maize, the expedition of al-Sawiq was the flour it is named after, and hearing and sight were "ear"
  and "eyes". The answers and notes that moved or are new have their Urdu.
- Nine questions printed one of their own rarer answers in Urdu (غرور, خلاصہ, امثال, لباس…) and are reworded. A test keeps it so.
- An Urdu name typed exactly right is no longer taken for another's either: "زیمبیا" (Zambia) counted as گیمبیا.

**Rarity levels: 269 answers in 97 questions moved**, only where the level was plainly wrong for how well known the answer is

- **Everyday words paid 75 or 100 points**, mostly in the questions added on 23 December: "Subhana rabbiya al-a'la" as an act of the
  prayer, "Ya Hayyu ya Qayyum", suicide among the things the Qur'an forbids, the night of the Mi'raj and digging a well (100 points);
  *rizq*, *khulafa'*, "Rabbana wa laka al-hamd", tawaf al-wada', prayer beads and the name Luqman (75). They now pay 25 or 50. The
  name of the game itself, *ghawwas* (diver), paid 75 and now pays 10.
- Well-known people and places: al-Husayn as a martyr 2 → 1, Alif Lam Mim 6 → 2, Musaylimah and al-Qaswa' 5 → 3, Sa'd ibn al-Rabi',
  al-Mukhtar and 'Uqbah ibn Nafi' (in Egypt and North Africa) 6 → 3, Tughril Beg 6 → 4.
- The other way, too easy: 'Umayr ibn al-Humam, Zayd ibn al-Khattab and Malik ibn Sinan 1 → 3, *nukul* (refusing the oath) 2 → 4.
- **"Name a Makki surah" stays, and its rarest answers are now the surahs scholars differ over** (owner): al-Mutaffifin, ar-Ra'd,
  al-Hajj, al-Insan, al-Bayyinah, al-Hadid, at-Taghabun and as-Saff are level 6, ar-Rahman and az-Zalzalah level 5. All but
  al-Mutaffifin used to be refused. Each is given as disputed in both al-Suyuti's *al-Itqan* and Ibn al-Jawzi's *Zad al-Masir*, and its
  note says so. Surahs agreed to be Makki move 6 → 5; the famous disputed ones (al-Fatihah, al-Ikhlas) stay easy.
- Levels the owners decided earlier were left alone. Every question still has a level 1 and a level 6 answer.

## 25 December 2026: a check of the whole game, and what it found

**Wrong answers taken out or put right**

- **"Name a scholar who died before 200 AH" and "… in the third century AH" accepted eleven modern scholars**, their
  years having lost a digit: Sayyid Qutb was "d. 196 AH" (he died in 1966), with Abul A'la Maududi, Mufti Muhammad
  Shafi', al-Sha'rawi, Ibn 'Ashur, Rashid Rida, Muhammad 'Abduh, Ashraf 'Ali Thanwi, Tabataba'i, Islahi and Wahbah
  al-Zuhayli. All eleven are gone from those two questions (they stay where they belong). A new test compares every
  scholar in the century questions with the year the rest of the bank gives.
- The *Gulistan* was credited to 'Abd al-Rahman al-Sa'di (d. 1376 AH); it is by Sa'di of Shiraz (d. 691 AH).
- *Mukhtasar Minhaj al-Qasidin* is by Ahmad ibn 'Abd al-Rahman ibn Qudamah (d. 689 AH), and now says so; the name of a
  book by the other Ibn Qudamah no longer counts for him.
- Three Kandhlawi scholars had CE years marked AH: now 1402, 1394 and 1384 AH.
- "Zahir al-Din al-Kabir" is the father, 'Ali ibn 'Abd al-'Aziz al-Marghinani, not his son al-Hasan
  (al-Fawa'id al-Bahiyya).
- **Al-Sighnaqi died in 714 AH** in every question; three said 711 (owner). A note by his student al-Itqani gives 714, most
  editors of his books prefer it, and 711 may come from a meeting he had in Aleppo that year (R. Yaran, "Siğnâkî", TDV
  İslâm Ansiklopedisi 37; the note is reported in the edition of *al-Nihayah*, 1:21, by way of shamela.ws/author/2768).
- "Leeches and lice blood" (دم البراغيث) is **flea** and lice blood.
- *Bidayat al-Mujtahid* was both a right and a wrong answer in the Maliki books question: it is right. Midhat Pasha's
  death year is 1884 in both questions.
- **A wrong answer could count as a right one spelt nearly the same**: كان (a verb) as كأنّ (a particle), "Arab" as
  "A'rab" (the Bedouins), "Al-Shifa" as al-Ghazali's *Shifa' al-Ghalil*. A known wrong answer, typed exactly, is now
  wrong (`spelledAsNearMiss` in `src/lib/validation.ts`).

**Bugs fixed**

- **Halaqa could stick for good** when everyone dropped out and only one player came back: the absent player was still
  the host. Whoever is there becomes the host.
- **Halaqa no longer asks the questions of today's daily dives** (normal or easy), which gave away their answers.
- Coming back to a Halaqa under another player's name no longer gives two players the same name.
- **If the site's server was slow to reply when the page opened, the answer checker, Halaqa and friends' groups were
  missing until the page was reloaded.** The game now asks again every 15 seconds.
- **A lot of practice could shorten the daily streak**: only the last 365 dives were kept, practice included. Practice
  and daily dives are now kept apart (365 and 1,100).
- Easy mode: the report and the list of past dives now say "Easy dive", past dives show only easy replays, and "Each
  question" gives easy mode's 5 and 40 seconds.

## 24 December 2026: the game in Urdu

- **A third language, اردو** (owner), in the first-visit choice and in Settings: menus, rules, sheets, live
  rooms, ranks, tips, the shared result, and, unlike Arabic mode, **the questions, the answers' names and the
  notes on right and wrong answers** as well (414 questions, 26,983 answers, 635 notes on wrong answers). The
  Arabic question still shows below when "Arabic prompts" is on.
- **Answers count in Urdu, Arabic or English, for the same points**, in dives and in live rooms. Urdu may be
  typed with or without titles and blessings (حضرت، رضی اللہ عنہ), on an Arabic keyboard, joined or apart, and with
  a closing verb (زکوٰۃ دینا). Every English and Arabic name in the bank is judged as before; a few shorter names in
  Arabic script now count too, because Urdu uses them.
- **Every bit of the Urdu is a draft written with AI assistance** and needs an Urdu-speaking reviewer: the
  interface (`src/i18n/ur.tsx`, `tipsUr.ts`) and the questions (`content/urdu/`, described in `content/README.md`).
- **The notes on right answers are in Urdu too** (owner, 25 December): 8,166 different notes, in `content/urdu/notes.txt`, one
  line each, found by their English. For 1,200 or so Arabic words the Urdu name already gives the meaning, so no note is
  shown. In sources, verse and hadith numbers are written in Urdu; the names of books and websites stay in English letters so
  players can find them. The wording was checked by program: every number, verse and year is the one in the English (a unit
  test keeps it so), and every Urdu word was looked for in three dictionaries; the 315 they do not have, nearly all names and
  plurals, were read, and so were the names of authors and books. Quotations of verses and hadith in these notes are
  our own plain Urdu, not a published translation, so a scholar should read them first.
- **The meanings of the Arabic words were checked against dictionaries**: all 1,646 in the `arabic-*` questions, in two typed
  Arabic-Urdu dictionaries, then Hans Wehr and Lisan al-'Arab for those not found there; Gulf pearling and dress words
  online. The translated answers of the other questions were compared by program with these and two English-Urdu lists;
  the short ones that differed, and all 2,269 longer phrases, were read. 26 were corrected.
- **The Urdu of the questions is its own file** (`questions.ur.json`, 660 KB compressed) and so are the two Urdu
  fonts (Noto Nastaliq Urdu for reading, Baloo Bhaijaan 2 for buttons and labels; both under the SIL Open Font
  Licence). Only players who choose Urdu fetch the questions and the Nastaliq font; the small label font (38 KB)
  also draws the word اردو on the language buttons. Everyone's app grows by about 20 KB compressed.
- **The answer checker also gives a name and a reason in Urdu**, two more short fields in each reply it writes (a
  slightly larger bill per check). They are kept in two new columns: **new migration `0008_urdu.sql`**, which the
  deploy workflow applies. The review page can edit the Urdu name, and `npm run review:merge` carries it into `content/urdu/`.
- **Nothing in a pull request is held up by missing Urdu**: `npm run bank` lists what has none, and the game shows
  it in English and Arabic until someone adds it.
- Also fixed in Arabic mode: labels cut off at the edge of the two report charts, the depth beside the diver
  written back to front, and the hint in an empty answer box starting on the wrong side.

## 24 December 2026: the Prophet's ﷺ family, wider and re-ranked

- **`prophets-family`** (owner): his parents, grandfather, wives, children, al-Hasan and al-Husayn,
  the uncles Abu Talib, Hamzah, al-'Abbas and Abu Lahab, and Ja'far al-Sadiq and Muhammad al-Baqir are
  all level 1. The question now also covers descendants, grandparents and cousins, with 42 more
  people ranked from level 2 (Zayn al-'Abidin) to 6 (Jumanah bint Abi Talib).
- **`prophets-family-tree`**: the same people are level 1 there, so the two questions agree.
- **Abu Jahl is not accepted** in either, with a note saying why: he was of Banu Makhzum, not an uncle.

## 24 December 2026: Siyar is its own fiqh chapter, with two more; milk brother regraded

- **`fiqh-chapters`: Siyar added** (level 4). "Siyar" was taken as a misspelling of Siyam and scored as
  Sawm; it is a separate chapter, on war and treaties (reported by an owner from a dive). Two more
  chapters were misread the same way and are added: Sariqah (taken as Sharikah; level 4) and Ikrah
  (taken as Iqrar; level 5).
- **`arabic-family`: Akh min al-rada'ah (milk brother) 6 → 2** (owner). It was the
  only level 6 answer, and every question needs one: Zi'r (a wet nurse, or her husband) is added.

## 24 December 2026: Danah at 350, the Prophet's ﷺ family, three surah questions retired

- **Danah now needs 350 points (3,500 m)**, up from 325 (owner). Jiwan stays at 250 and Durrat al-ʿIlm at 600.
- **`prophets-family` levels** (owner): his well-known children (Zaynab, Ruqayyah, Umm Kulthum,
  al-Qasim and Ibrahim, with Fatimah already there) are level 1, beside al-Hasan and al-Husayn.
  Maymunah, Safiyyah, Juwayriyah, Umm Habibah, Zaynab bint Khuzaymah and Mariyah move 3 → 4, and
  Abu al-'As and Thuwaybah 4 → 5.
- **`quran-short-surahs`, `quran-surahs` and `quran-juz-amma` retired** (owner): a player who knows
  the surahs can name any of them, so there are no fair common and rare answers. Dive 10
  (23 December) keeps `quran-short-surahs`.
- **`npm run schedule` now swaps only the retired question** on a later day, for the one of its
  category used furthest from that day. It used to deal the whole day again, which could repeat
  other questions within a few days. Its check no longer fails on today's dive.

## 23 December 2026: 40 new questions (batch 5 of 5)

- **40 new questions with 3,349 answers**: Companions of the conquests and the Suffah, women known as Umm, and families of Companions; prophecies, special gifts, words, trials and the Prophet's family tree; offices and titles, North Africa, the Seljuks and Safavids, and Southeast Asia; manners, narrators and short sayings in hadith; charity, modern issues, 'Id, family and court terms in fiqh; popular surahs, roles, groups and what Allah does in the Qur'an; North Africa, the Gulf, Central Asia and the Levant; Arabic verbal nouns, trade, doers and travel.
- Seven are cut from dates, names and titles already in the bank: one on when scholars died, two on authors by subject, one on names ending in al-Din, and three on when books were written.
- References marked "Check in" name a standard work to check; they have not been opened for each answer.
- The daily dives are dealt again to include them. No new migration.

## 23 December 2026: 40 new questions (batch 4 of 5)

- **40 new questions with 3,353 answers**: Companions at Hudaybiyah, in al-Baqi' and behind the occasions of revelation; the Trench, the conquest of Makkah and the Farewell Hajj; Mongol, African, Ottoman and modern history; the body, nature and household in hadith; wudu, Hajj and fasting; Surat Yusuf, time, speakers and places in the Qur'an; Saudi Arabia, India, Iran and landscapes; Arabic opposites, home and health words.
- Seven are cut from dates, names and titles already in the bank: two on when scholars died, one on authors in the hadith sciences, three on when books were written, and one on titles that speak of guidance.
- References marked "Check in" name a standard work to check; they have not been opened for each answer.
- The daily dives are dealt again to include them. No new migration.

## 23 December 2026: 40 new questions (batch 3 of 5)

- **40 new questions with 3,204 answers**: Companions in Egypt, in the later wars and around the conquest of Makkah; Uhud, expeditions and stories of the prophets; Umayyad, Abbasid, Andalusi and Indian history; adhkar, rights and descriptions of Paradise; halal and haram animals, obligations and marriage; Surat al-Baqarah, angels, feelings and rulings in the Qur'an; Pakistan, Turkey, Palestine and Indonesia; Arabic plurals, feelings and town words.
- Six are cut from dates, names and titles already in the bank: two on when scholars died, one on nisbahs, two on when books were written, and one on abridgements.
- References marked "Check in" name a standard work to check; they have not been opened for each answer.
- The daily dives are dealt again to include them. No new migration.

## 23 December 2026: 40 new questions (batch 2 of 5)

- **40 new questions with 3,061 answers**: Khazraj, Aws and Quraysh, the Hijrah, Badr and Surat al-Kahf, inventions and trade goods, famous hadith by their opening words, forbidden sales, Makkah and Madinah, food, and Arabic names with their meanings.
- Seven are cut from facts already in the bank (names, authors, dates and titles); a question about dates stays out of easy mode.
- References marked "Check in" name a standard work to check; they have not been opened for each answer.
- The daily dives are dealt again to include them. No new migration.

## 23 December 2026: 40 new questions (batch 1 of 5)

- **40 new questions with 2,536 answers**, in all ten subjects: groups of Companions, deeds and things in the hadith, commands and
  prohibitions of the Qur'an, the Prophet's ﷺ character and life, Ottoman lands, early conquests, prayer, Muslim peoples and languages.
- Three of them (scholars who died before 200 AH and in the third century, modern books) are cut from facts already in the bank.
  Questions about when someone lived stay out of easy mode.
- References marked "Check in" name a standard work to check; they have not been opened for each answer.
- The daily dives are dealt again to include them. No new migration.

## 23 December 2026: every question reaches the daily dives

- **Upcoming dives are dealt again from every question in play.** Before, 68 questions never came up in the year ahead
  and some repeated within days. Now all of them come up, a question returns after 15 days at the earliest (easy mode: 10),
  and new questions join when `npm run schedule` is run. The check fails if a question in play is never asked.
- Days up to a week after the run keep their questions; there only a retired question is swapped.
- **The 62 flagged answers are reviewed**: 60 confirmed, some with the scholars' disagreement noted; two became explained near misses
  (*al-Nasikh wa al-Mansukh* printed under Ibn Hazm's name, and Hajar in the Qur'an's story of Ibrahim).
- No new migration.

## 23 December 2026: smaller fixes from the review

- **Halaqa**: an answer the checker can't confirm is no longer called wrong (it still uses one of the three tries, as
  in a dive). A book name that several books share asks for the author without using a try, as in a dive. Reasons
  are shown in Arabic to players who chose Arabic. A player whose halaqa has been forgotten is told so, instead of
  "reconnecting" for ever (new `GET /api/rooms/<code>`). Names lose invisible characters that reverse the text around them.
- **Answers held twice**: 68 of the 512 accepted answers on the live site name an answer that is also in the content files,
  some at another level. The game and the server now treat them as the listed answer, at its level. This also stops
  "which book?" being asked when there is only one (Al-Asl). The database rows are unchanged.
- **The checker's Arabic explanations** are kept after a reload.
- **Privacy sheet**: says what the delete button does and does not delete, which limits are counted, and when the
  counts go; they are now deleted every hour even when nobody is playing.
- **Deploys** fail their health check when the site can't reach its database.
- **Review page**: the checker's cost is worked out from the prices of the checker in use (Gemini), not Claude's.
- A group address that can't be read gives "no such group", not a server error.
- No new migration.

## 23 December 2026: legendary pearl threshold

- Durrat al-ʿIlm now begins at 6,000 m / 600 points; the Pearl Banks, Reefs, Open Deep and
  Darkness remain at 60 / 600 m, 150 / 1,500 m, 250 / 2,500 m and 325 / 3,250 m.

## 23 December 2026: fixes from a review of the whole project

- **Reloading behind "Leave the dive?" no longer buys breath.** The dialog's ten-minute pause was saved as
  breath, so a reload gave a daily question over 600 seconds. A reload now gives back only what was left.
- **The nightly email lists every accepted answer once.** It listed answers first given that calendar day, so
  those accepted after it was sent (20:00 UTC), or on a later day's recheck, never appeared. It now covers the 24
  hours since the last one. The first email after this deploy starts there; earlier gaps are on the review page.
- **No second copies of listed answers.** The checker sees only 40 of a question's answers; when it accepts an
  answer under a name that is on the full list, the listed answer is scored, at its own level. Copies already in the
  archive are left as they are.
- **Reviewers' names and sign-in addresses stay out of the content files** (`npm run review:merge` writes "Verified
  by a reviewer"): the repository is public.
- **Answers for retired questions no longer block others**, neither in a player's saved queue nor in the hourly
  rechecks. A waiting answer that its question now lists is settled by the recheck.
- **Halaqa answers have an hourly limit on new answers** per network address: `ROOM_SUBMIT_PER_IP_HOURLY`, 300 by
  default (higher than solo play's 120, as a class may share one address). Answers seen before do not count.
- No new migration.

## 23 December 2026: weekly content update (28 new questions, 1,553 answers)

- **28 new questions, 1,402 answers** (content files only; no game code changed):
  - Qur'an: `quran-duas` (du'a's of the Qur'an, by their words or by who made them, 71), `quran-parables`
    (48), `quran-named-verses` (verses with their own name, like Ayat al-Kursi, 33). Every verse was looked
    up in the Uthmani text (the `quran-json` package: quranenc.com text, Saheeh International).
  - Hadith: the books of `hadith-abu-dawud-books` (43), `hadith-tirmidhi-books` (49), `hadith-nasai-books`
    (52, with sunnah.com's book 35b) and `hadith-ibn-majah-books` (38), from the sunnah.com indexes;
    `hadith-bukhari-teachers` (50 shaykhs, each with a chain in the Sahih where he is al-Bukhari's first name).
  - Prophets & Sirah: `prophets-ibrahim-story` (40), `prophets-isa-maryam-story` (50),
    `prophets-dawud-sulayman-story` (51), each checked in the verse given; `prophets-delegations` (73 tribes
    that sent a delegation, from Ibn Sa'd's chapter on the wufud and Ibn Hisham).
  - Books: `books-nawawi` (31), `books-ibn-rajab` (46), `books-ibn-abi-al-dunya` (59), `books-ibn-hazm` (36),
    from their Shamela author pages (44, 184, 273, 2) and Rasa'il Ibn Hazm; each answer names its book page.
  - Scholars: `scholars-qadis` (famous judges, 48), `scholars-laqabs` (scholars known by a nickname, 48).
  - History: `history-iran-rulers` (rulers of Iran, Afghanistan and Central Asia, 59, from Bosworth's New
    Islamic Dynasties and Wikipedia's lists), `history-royal-women` (48).
  - Fiqh: `fiqh-qada` (judgeship, claims and testimony, 53; every Arabic term found in al-Mughni),
    `fiqh-adornment` (the fitrah, dress and adornment, 48).
  - Arabic: `arabic-particles` (60, from Mughni al-Labib and al-Jana al-Dani; `strict: yes`), `arabic-horses`
    (60, from al-Tha'alibi's Fiqh al-Lughah and Lisan al-'Arab), `arabic-learning` (words of study and books, 61).
  - Places: `geography-oic-capitals` (61), `geography-caucasus-volga` (35). Sahabah: `sahabah-sham`
    (Companions who settled or died in al-Sham, 51, mainly from Khalifah ibn Khayyat's Tabaqat).
- **Grown** (151 answers): `prophets-opponents` 33 → 50, `geography-centres-of-learning` 33 → 48,
  `history-cities-founded` 34 → 53, `arabic-islamic-phrases` 34 → 56, `prophets-miracles` 34 → 54,
  `fiqh-taharah` 35 → 56, `hadith-signs-of-the-hour` 35 → 48, `geography-africa-cities` 35 → 52,
  `fiqh-conditions-of-salah` 33 → 40. Existing answers and levels unchanged.
- **Flagged "?" for a reviewer** (48). Most are in `quran-named-verses` (15: names whose verse scholars differ
  on, or whose use needs confirming; six names used mainly in Shi'i works were left out) and `quran-parables`
  (9: verses that may not count as a mathal). Others: four books of al-Nawawi (attribution), al-Nasikh wa
  al-Mansukh of Ibn Hazm, Ahmad ibn Hanbal as a direct shaykh in the Sahih, Hajar in the Ibrahim story,
  al-Baydawi as qadi, Jerusalem / Ramallah / Aden as capitals, Grozny, Makhachkala, Kubachi and Yerevan, six
  places of death in `sahabah-sham`, two du'a's, and Tirana as a city founded by Muslims.
- `quran-named-verses` (33) and `books-nawawi` (31) are close to 30: dropping their flagged answers would take
  them under it.
- Web pages were read through a summarising tool, and some sites (sunnah.com hadith pages, Turath, parts of
  Wikipedia) could not be opened; a reviewer should open the cited page before confirming an entry.
- New questions are not in the frozen daily dives already scheduled; they appear in practice and Halaqa, and in
  daily dives only when future days are dealt again.

## 23 December 2026: Visitor and player counts

- **The owners can see how many people visit, play, and play on more than one day**: on the review
  page ("Visitors and players", last 30 days and totals) and in the nightly summary email.
- **No one is identified.** Each browser keeps its own tally of days (`src/lib/dayCount.ts`) and
  sends, once a day each, "a visit" or "a play" and which day of its tally it is
  (`POST /api/count`, `worker/visitors.ts`). No id, no cookie, no outside service. Playing means
  beginning a dive (daily or practice) or a Halaqa. Players from before today start from their
  saved dives, so they do not count as new. The privacy sheet says all this, in both languages.
- "People" are browsers: two devices count twice, and clearing browser data starts again.
- **New migration `0007_day_counts.sql`**: the deploy workflow applies it.

## 21 December 2026: Easier pearl and sea-stage thresholds

- **Lowered the depth thresholds for the six pearl awards**: Majhulah starts at 0 m for any
  positive score, with Badlah at 600 m, Qulwah at 1,500 m, Jiwan at 2,500 m, Danah at 3,250 m
  and Durrat al-ʿIlm at 4,250 m (60, 150, 250, 325 and 425 points above the 0-point Majhulah
  floor). The final threshold was later raised to 600 points / 6,000 m on 23 December 2026.
- **Updated sea-stage progression and corresponding water-depth colour transitions** to the
  revised stage boundaries.
- **Updated English and Arabic in-game tips and README documentation** to describe the revised
  pearl thresholds.
- **Updated tests for the revised boundaries**, covering stage and pearl thresholds and
  next-pearl requirements.

Changes since the code as originally sent (`ghawwas-al-ilm.zip`, imported unchanged as commit
`bbe4351`). See everything at once with `git diff bbe4351 HEAD`; each commit below has the
detail.

## 21 December 2026: Hanafi scholars from al-Laknawi's al-Fawa'id al-Bahiyya

- **471 new answers to `scholars-hanafi`** (51 → 522), one for each biography in 'Abd al-Hayy
  al-Laknawi's *al-Fawa'id al-Bahiyya fi Tarajim al-Hanafiyya* (Cairo 1324 AH print; digital text
  from OpenITI, Shamela 132617) that was not already an answer. 24 already in the question were
  skipped; 17 entries too thin to name a person (a bare "Khalil", "Muhyi al-Din") were left out.
  Each source line gives the page of the Cairo print. Spot-checked against a scan of the 1876
  Lucknow lithograph the owner supplied.
- **Levels come from outside sources only**: 3 if the scholar is on Wikipedia's *List of
  Hanafis* (10), 4 if he has an entry in al-Zirikli's *al-A'lam* (125), otherwise 5 if Laknawi
  gives a death year or names his works (229), 6 if he gives neither (107). Existing answers keep
  their levels. Death years in notes are al-A'lam's; years were not taken from Laknawi's text,
  because automatic extraction there sometimes caught another person's date.
- Two entries are flagged `?` (an identification and a misprinted nisba). Matching to al-A'lam was
  partly automatic and then checked by hand; **a qualified reviewer should check levels and
  identities**, as for the fiqh-book levels below.
- Four extant Hanafi fiqh books that Laknawi names were added to `books-hanafi` (and so
  `books-fiqh`) at level 5: al-Khassaf's *Kitab al-Hiyal* and *Adab al-Qadi*, al-Sadr al-Shahid's
  *Sharh Adab al-Qadi* and Ibn al-Simnani's *Rawdat al-Qudat*, each also found in OpenITI.

## 21 December 2026: close spellings are checked word by word

- Bug fix: "Mukhtasar al-Karkhi" was accepted as "Jami' al-Ummahat" (a different, Maliki book)
  because the typo allowance for a long name could all be spent on the one word that tells two
  books apart. For names of two or more words, no word may be swapped for a different word: each
  may carry a slip (one edit, or what its own length allows, compared as typed) but not more
  (`wordsAreClose` in `src/lib/validation.ts`). After review, the rule was narrowed so ordinary
  slips pass as before: of 6,195 one-letter slips across the bank, 5,817 are accepted (5,819
  before the rule); 5 that used to reach the wrong answer now reach the right one (e.g. "Musnad
  al-Shaiyyin" is al-Shamiyyin, not al-Shafi'i) and 7 are refused ("al-abi" for "al-Nabi", which
  the spelling rules read as "Abu"). A test guards the overall rate.
- **Levels in this PR need a qualified reviewer.** About 300 fiqh-book answers were regraded from
  AI research reports and my own judgement (the level-6 rebalance, both audits and the
  six-level criteria below). They are not settled until a qualified reviewer has checked them.
- Content: "Mukhtasar al-Karkhi" (the Hanafi text by al-Karkhi, d. 340 AH) is now an answer to the
  fiqh and Hanafi book questions (level 6, next to its commentary). Checked against three
  independent sources, named in the entry (Ençakar's 2017 article, Hajji Khalifah's Kashf al-Zunun,
  and an edited Hanafi text quoting it); not flagged `?`, as the owner asked for no separate review.
- Rarity (owner's call): the six Deobandi fatwa collections (Imdad al-Fatawa, Fatawa Rashidiyyah,
  Kifayat al-Mufti, Fatawa Dar al-'Ulum Deoband, Fatawa Mahmudiyyah, Ahsan al-Fatawa) moved from
  level 5 to 2 in `books-hanafi` and `books-fiqh`, because most students in Deobandi curricula know them.
- Rarity (second audit, applied except for the Deobandi fatwa books above): 86 more fiqh books in
  the four school lists regraded by how widely each is known (beginner primers to 1-2, standard
  commentaries to 3, glosses and fatwa collections to 4); al-Jami' of al-Khallal (lost original)
  moved from 5 to 6. `books-fiqh` follows the school lists. This reverses earlier gradings in
  this PR's own first pass; the audit is an unreviewed AI report, so a qualified reviewer should
  check it.
- New at level 1 (owner's request), in `books-hanafi` and `books-fiqh`: Ta'leem al-Haqq (Taleemul
  Haq, a Hanafi manual by Shabbir Ahmad E. Desai in Urdu and English, built on Kifayatullah's
  Ta'lim al-Islam), the Safar Islamic Studies textbook series (Safar Publications) and the
  An-Nasihah Islamic Curriculum (An Nasihah Publications). The last two are English curriculum
  series with fiqh units, not single fiqh books; sources are shop listings named in the entries.
- Rarity (owner's feedback): Al-Hadiyyah al-'Ala'iyyah and Qurrat 'Uyun al-Akhyar, both by Ibn
  'Abidin's son 'Ala' al-Din, are not well known and moved to level 4 (they were 1 and 4).
- Shared book names ask for the author: when a bare name matches more than one book in a book
  question ("al mabsut" is al-Sarakhsi's Mabsut and Imam Muhammad's Al-Asl, also called Al-Mabsut),
  the game lists those books with their authors and asks the player to be more specific. This is
  not a wrong answer and uses no try (in Halaqa it does count as a wrong try). Books questions
  only; the Ottoman sultans and letters keep their current behaviour.
- Bank build: an included answer used to be dropped whole when one of its aliases matched a name
  already in the question. Now only that alias is dropped and the answer stays. This restores five
  answers to `books-fiqh` (al-Asl, al-Ashbah wa al-Naza'ir of al-Suyuti, al-Iqna' of al-Hajjawi,
  al-Muharrar of Majd al-Din, al-Sharh al-Kabir of Ibn Abi 'Umar). `+id` in an include line keeps
  all of an answer's aliases on purpose (used for al-Asl's "Al-Mabsut" in `books-fiqh`).
- Rarity (owner's feedback): three level-1 books moved to level 2 (Student of Knowledge):
  Adab al-Mashy ila al-Salah (`books-hanbali`, and `books-fiqh` through its include), and the
  modern handbooks Mukhtasar al-Fiqh al-Islami and al-Durus al-Muhimmah li-'Ammat al-Ummah
  (`books-fiqh`). They are known to students of a basic syllabus, not to laymen.
- Rarity (owner's call): al-Hidayah, its commentaries al-Binayah, Fath al-Qadir and al-'Inayah,
  and Imam Muhammad's al-Asl (al-Mabsut), al-Jami' al-Saghir and al-Jami' al-Kabir moved from
  level 3 to 2 in `books-hanafi` and `books-fiqh`: students meet them alongside al-Hidayah in the
  Dar al-'Ulum curriculum. Al-Siyar and al-Sarakhsi's al-Mabsut stay at 3.
- Rarity (owner's six-level criteria, applied book by book): 64 more fiqh books moved by the
  survival / mufti-recall / syllabus / archive tests, mostly from level 5: standard glosses and
  major commentaries to 3-4, student texts and modern study manuals to 2. The new levels are my
  own judgement against the criteria, not a checked ranking: a qualified reviewer should look at
  them.
- Rarity: too many answers sat at level 6 (Shaykh al-Islam), e.g. 236 of 506 on `books-fiqh`.
  - Fiqh book questions (`books-fiqh`, `-hanafi`, `-maliki`, `-shafii`, `-hanbali`): level 6 is now
    kept for books that **no longer exist** (known only by name or through quotations). Every book
    still in print or on Shamela/Turath moved to level 5 (154 answers). Level 6 there now holds
    four lost books, each with three sources in its entry: Mukhtasar al-Karkhi (Hanafi), and, new,
    al-Asadiyyah of Asad ibn al-Furat (Maliki), al-Hujjah of al-Shafi'i (his old Baghdad school) and
    al-Shafi of Ghulam al-Khallal (Hanbali, lost apart from a fragment).
  - Other book lists: books whose author is a household name (al-Nawawi, Ibn Taymiyyah, Ibn Rajab
    and so on) moved from level 6 to 5 in `hadith-commentaries`, `books-rijal` and
    `arabic-grammar-books` (35 answers). The author list was my judgement: **a reviewer should check.**
  - Both edit levels set earlier; flagged here as a reversal of earlier grading.
- `books-fiqh`: the 509 answers regraded by curriculum and fatwa authority, as set out in the
  owner's audit (112 moves): Layman 4 → 19, Student 13 → 31, Scholar 15 → 41, Mufti 14 → 39,
  Grand Mufti 459 → 373, Shaykh al-Islam 4 → 6 (al-Wadihah of Ibn Habib and al-'Utbiyyah join the
  lost books). Primers (Nur al-Idah, Safinat al-Naja, Matn Abi Shuja') are now level 1; Radd
  al-Muhtar, al-Mughni, al-Majmu' and al-Mudawwanah level 4. The audit came from an AI research
  report built on study-guide pages (SeekersGuidance and similar), **a qualified reviewer should
  check the levels.** The four school questions now take the same level for every book as `books-fiqh` (139 moves: the Hanafi, Maliki, Shafi'i and Hanbali book questions), so a book has one level everywhere. To do this the bank format
  gained `include: books-hanafi @nur-al-idah=1` (one included answer at its own level); documented
  in `content/README.md`. Reverses earlier gradings; flagged here.
- Two more lost books at level 6: al-Mawaziyyah of Ibn al-Mawwaz (Maliki, in `books-maliki` and
  `books-fiqh`) and Latif al-Qawl of al-Tabari (`books-fiqh` only; the Jariri school has no
  question), each with three sources named in the entry. Al-Mawaziyyah is known through quotation
  (the sources don't say outright that it is lost); a suggested "al-Mabsut of al-Tabari" and the
  Ta'liqah of Abu Hamid al-Isfarayini were left out as unconfirmed.
- `npm run bank` now warns when level 6 is the largest level of a question, or 30% or more of its
  answers (it still builds; the warning only points at lists to look at again).

## 21 December 2026: weekly content update (25 new questions, 1,327 answers)

- **25 new questions, 1,316 answers** (content files only; no game code changed):
  - Qur'an: `quran-body-parts` (53), `quran-objects` (made things: the staff, the shirt, the tablets…, 56),
    `quran-materials` (metals, gems, fabrics, 36). Every verse reference was checked against the Uthmani text.
  - Hadith: `hadith-muslim-books` (the Introduction and 56 books of Sahih Muslim, sunnah.com/muslim),
    `hadith-muwatta-books` (the 61 books of al-Muwatta', sunnah.com/malik and the iium.edu.my translation).
  - Sahabah: `sahabah-aqabah` (the 75 at the second pledge of al-'Aqabah, from Ibn Kathir's list in al-Bidayah),
    `sahabah-commanders` (leaders of the saraya, 42, from Wikipedia's list of expeditions, Ibn Hisham and al-Bukhari).
  - Prophets & Sirah: `prophets-musa-story` (54) and `prophets-yusuf-story` (43), people, places and things in the
    Qur'anic stories, each checked in the verse given.
  - Books: `books-ibn-hajar` (50), `books-dhahabi` (46), `books-ibn-al-jawzi` (53), from their author pages on
    al-Maktaba al-Shamela (author/202, 362 and 51); each answer names its book page.
  - Scholars: `scholars-iraq` (86), `scholars-arabia` (60), `scholars-sciences` (the branches of learning, 55).
  - History: `history-viziers` (59), `history-treaties` (54).
  - Fiqh: `fiqh-janaiz` (38), `fiqh-measures` (weights, measures and coins, 34), `fiqh-food-slaughter` (48); the
    Arabic terms were checked in al-Mughni (OpenITI).
  - Arabic: `arabic-camels` (40, the ages from al-Tha'alibi's Fiqh al-Lughah), `arabic-weapons` (42, checked in
    Lisan al-'Arab), `arabic-sounds` (64, animal cries and other sounds, from Fiqh al-Lughah).
  - Places: `geography-regions` (historic regions, 53, each with an entry in Yaqut's Mu'jam al-Buldan),
    `geography-ports` (57).
- **Grown** (11 answers): `quran-animals` 30 → 33 (livestock, wild beasts, beast of prey), `quran-named-people`
  31 → 33 (al-Jibt, al-Zabaniyah), `sahabah-titles` 33 → 39 (Umm al-Mu'minin, al-'Atiq, Haydar, al-Ashajj, Hamiyy
  al-Dabr, Dhu al-Nur). `history-umayyad-caliphs` (30) already lists every Umayyad of Damascus and Córdoba.
- **Flagged "?" for a reviewer** (5): Abu Burdah ibn Niyar and Abu al-Mundhir Yazid ibn 'Amir (names to check in
  Ibn Hisham's 'Aqabah list), Akhbar al-Nisa' (attribution to Ibn al-Jawzi questioned), 'Abd al-Rahman ibn Ziyad
  al-Zabidi (death year), al-Khasibi (vizier's dates).
- Fewer than the 30 new questions aimed for: the rest could not be sourced well enough this week.
- New questions are not in the frozen daily dives already scheduled; they appear in practice and Halaqa, and in
  daily dives only when future days are dealt again.

## 20 December 2026: the checker's explanations in Arabic

- Players who chose Arabic now see why an answer was ruled out, or kept for review, in Arabic:
  - the checker writes each explanation in Arabic as well (`reason_ar` in its JSON, `reasonAr` on
    a verdict, dropped if it holds another script's letters: `cleanArabicText`);
  - it's stored in the new column `archive_answers.reason_ar` (**migration 0006**, applied by the
    deploy workflow's `npm run db:migrate`), so later players get it from the archive too;
  - the game's own fixed messages ("Saved for a reviewer to check.", "The answer checker could not
    be reached…", "Another way of writing X.") are translated in `src/i18n/reasons.ts`.
- Anything with no Arabic (answers checked before today, a reviewer's own reason) shows a general
  Arabic line, not English. A near miss's note from the question files (483 notes, English only)
  keeps its hint: an Arabic line, then the English note. English players see what they saw before.
- A reviewer who rejects with a new reason clears the stored Arabic one; an alias clears it too.

## 20 December 2026: weekly content update (15 new questions, 956 answers)

- **15 new questions, 911 answers** (content files only; no game code changed):
  - Qur'an: `quran-oaths` (things Allah swears by, 50), `quran-numbers` (numbers said in the Qur'an, 40).
    Every verse reference was checked against the Uthmani text and the Saheeh International translation.
  - Hadith: `hadith-bukhari-books` (the 97 books of Sahih al-Bukhari, as numbered on sunnah.com).
  - Prophets & Sirah: `prophets-possessions` (the Prophet's named swords, mounts, bows, armour… 55, from
    Zad al-Ma'ad's chapters on his weapons, mounts and clothing), `prophets-tribes` (tribes and clans of his
    time, 75, every name found in Ibn Hisham's Sirah).
  - Books: `books-quran-sciences` (65), `books-hadith-sciences` (49), `books-adab` (70). Each answer names its
    text in the OpenITI corpus (openiti.org), which mirrors al-Maktaba al-Shamela; every id was checked to exist.
  - Fiqh: `fiqh-jinayat` (criminal law, wounds and blood money, 55; every Arabic term occurs in al-Mughni).
  - Arabic: `arabic-professions`, `arabic-clothing`, `arabic-nature`, `arabic-house`, `arabic-character`
    (48–66 words each; answers in Arabic, the meaning shown as a note).
  - Places: `geography-islands` (56).
- **Grown** (45 answers): `scholars-creed` 30 → 47, `fiqh-madhhabs` 30 → 40 (sects named by al-Shahrastani),
  `fiqh-sawm` 32 → 40, `quran-day-of-judgement` 32 → 38, `fiqh-voluntary-prayers` 30 → 34 (and the
  innovated Salat al-Ragha'ib as a near miss).
- **Flagged "?" for a reviewer** (7): Yawm al-Fath and al-Yawm al-'Aqim (exegetes differ on whether they mean
  the Day of Judgement); the donkey 'Ufayr / Ya'fur (one or two?), al-Daj and al-Jam' (from al-Tabarani's report
  quoted in Zad al-Ma'ad); al-Mahasin wa al-Addad (attribution to al-Jahiz doubted); Mafia Island (Muslim majority?).
- New questions are not in the frozen daily dives already scheduled; they appear in practice and Halaqa, and in
  daily dives only when future days are dealt again.

## 20 December 2026: famous reciters: the readers at level 4, the four further readers, Imam Ahmad

- At the owner's request, in `quran-reciters` ("Name a famous reciter"):
  - the ten readers and their transmitters, borrowed from `quran-qurra`, are level 4 (Mufti);
    they were 5 or 6;
  - the four further, non-canonical readers count now, at level 5 (Grand Mufti): al-Hasan
    al-Basri, Ibn Muhaysin, al-Yazidi and al-A'mash. This changes the earlier choice to leave
    them out of this question;
  - Imam Ahmad ibn Hanbal counts at level 6 (Shaykh al-Islam): he had his own chosen reading
    (ikhtiyar), read by his son 'Abdullah, recorded by al-Hudhali in al-Kamil fi al-Qira'at (as
    cited by Dr Mustafa 'Alyan in a lesson on Hanbali usul al-fiqh, supplied by the owner).
- New include syntax for this: `include: quran-qurra=4` puts every borrowed answer at that level
  (`scripts/bank/format.mjs`, `content/README.md`). Without `=n`, borrowed answers stay level 5 or
  rarer as before.

## 20 December 2026: the Sufism question now asks for a scholar of tazkiyah

- `scholars-sufis` (`content/scholars.txt`) now reads "Name a scholar known for tazkiyah
  (purifying the soul)" / "اذكر عالمًا اشتهر بتزكية النفس" instead of "a scholar or figure famous
  in the history of Sufism". Same id, answers and levels, so saved results and past dives still
  work; the answer checker judges new answers against the new wording.
- Six answers known more for poetry or metaphysics than for teaching tazkiyah stay (the owner's
  choice) with notes on how scholars judged them: Ibn 'Arabi (many, Ibn Taymiyyah among them,
  judged him a disbeliever, though others defended him), al-Hallaj (judged a heretic and executed,
  309 AH), and Rumi, 'Attar, Yunus Emre and al-Busiri (many criticised parts of their poetry as
  innovation).

## 20 December 2026: garbled Arabic names from the checker are hidden

- The checker's model sometimes slipped other scripts into an accepted answer's Arabic name
  (seen live: "كتاب الزهد ل0 ভবিষ্যতের احمد" for Kitab al-Zuhd, Telugu letters in
  "شرح علل الت06 అలాగే"). A name is now kept only if written wholly in Arabic script
  (`cleanArabicName`, `src/lib/arabic.ts`): new verdicts drop a garbled one (the answer itself
  still counts), and names already stored are hidden when sent to players and in the export.
  The database is not changed; reviewers still see the stored name on the review page and can
  correct it there.

## 19 December 2026: real daily spread from 20 divers; group weeks start on Monday

- **Changes the 16 December entry** ("Deeper than X% of divers"), at the request of the other
  owner: the real spread of a daily dive now replaces the estimate once **20** divers have finished,
  not 30 (`MIN_REAL_PLAYS`, `src/lib/crowd.ts`); 20 rather than the 10 first asked for, on review.
- Friends' group boards: "this week" is now the daily dives **since Monday** (UK date of the dive,
  `weekStartDive` in `src/lib/dailyDeal.ts`), not the last 7 dives; `WEEK_DIVES` is gone. The
  week's best diver and the column's tooltip say "since Monday".

## 19 December 2026: al-Qa'nabi added to the hadith scholars

- **Content fix** (`content/scholars.txt`, question `scholars-muhaddithun`): the automatic checker had accepted
  "Al Qanabi" as a new answer and wrote the Arabic as القَنابِي. The name is القعنبي (al-Qa'nabi, 'Abdullah
  ibn Maslamah, Malik's student, d. 221). He is now a listed answer (level 5, already in the bank for
  the students of the imams) and the spellings Al Qanabi, Al-Qanabi and Qanabi match him. An answer the
  checker already stored in the live database stays there until it is rejected or merged on the review page.

## 19 December 2026: your place on the daily dive; friends' groups offered on the results

- Once a daily dive shows the real spread, the results also say "You're #n of m divers today"
  (`placeAmong`, `src/lib/crowd.ts`): worked out in the browser from the anonymous counts, so no
  names and nothing new stored or sent. Ties share a place; your own dive counts once.
- A daily dive's results, for a player with no friends' group yet, show the "Dive with friends"
  card (make a group or join with a code). Joining there posts that dive's total to the group
  and shows its board (`FriendsCard`'s `onJoined`, `FriendsBoards`).

## 19 December 2026: Halaqa replaces String of Pearls

- **Halaqa (الحلقة)**, the live game for friends, rebuilt and renamed (String of Pearls is gone).
  No more turns or lives: everyone in the room gets the same question **at the same time** and
  answers in private, with 3 tries (`ROOM_TRIES`). A right answer scores its rarity as in a dive,
  and the three quickest right answers (by when they were sent) get a **speed bonus** of +15, +10
  and +5 (`SPEED_BONUS`). When everyone has answered, or the time is up, everyone's answers are
  shown for 8 seconds (the host can move on sooner); after the last question the highest total
  wins (ties are shared).
- **Settings in the lobby**, chosen by the host: 5, 10 or 15 questions; 20, 30, 45 or 60 seconds
  a question; all questions or easy ones only. A new room starts from the maker's own mode.
- Others' answers stay hidden until the question is over; the players list shows only who is
  typing and who has answered (the text you type is no longer sent to anyone).
- A live check may land up to 6 s after the question's time is up; later, it counts as a try.
- Files: `src/lib/room.ts` (rules, rewritten, with tests), `worker/room.ts`,
  `src/lib/roomClient.ts`, `src/components/screens/RoomScreen.tsx`, the room strings and the
  privacy text. Rooms saved by the old game are dropped (they were forgotten within the hour anyway).

## 19 December 2026: Halaqa wording changed from "right answers" to "correct answers"

- Changed “right answers” to “correct answers” in the Halaqa instructions.

## 19 December 2026: the dive stays in view when the iPhone keyboard opens

- **Bug fix** (`useSettleWhileKeyboardOpen`, `src/components/useKeyboard.ts`): on an iPhone, opening the
  keyboard sometimes left the question and the top of the card above the screen, with empty sea
  down to the keyboard. Safari scrolls the page to the answer box for the layout it had before
  the dive folds up for the keyboard; after folding, that scroll is too far. Now, when the screen
  folds up and for about a second after, the page is put back with the top of the dive at the top
  of what can be seen (or, if the dive is too tall, the answer buttons just above the keyboard).
  Tested in an emulated phone browser (a scroll like Safari's, then the check); not yet on a real iPhone.

## 18 December 2026: String of Pearls, live typing and easier to find

- **Live typing**: while it is another diver's turn, their answer shows under the breath meter as
  they type it ("Bilal is typing: Tafsi…"). What the turn's diver types is sent at most every
  150 ms (and once more when they pause) and passed straight on to the others by the room; it is
  never stored, and only the diver whose turn it is can send it.
- **Easier to find**: a "String of Pearls with friends" button under "Begin descent" at the top of
  the boat, and the String of Pearls card, strung with pearls, moved up to just under today's dive.

## 18 December 2026: String of Pearls, live multiplayer

- **String of Pearls (عِقد اللؤلؤ)**, the live game for friends, from the feasibility report. In a
  private room ("string") of 2–10 divers, players take turns threading pearls (different right
  answers to the same question) under one shared breath. Run out on your turn and you lose a
  breath (2 to start, 3 at most); the last diver with breath left wins. Answers score their
  rarity; a Shaykh al-Islam answer gives a breath back. The question changes after every diver
  still in has had 3 turns on it.
- **Live checks**: an answer not on the list is checked as in a dive (past verdicts at once). The
  first unknown answer of a turn pauses the breath, for 6 seconds at most; later ones on the same
  turn are checked with the breath running. Rooms have their own daily share of checks
  (`ROOM_CHECKS_DAILY`, default 200) within `CHECKER_DAILY_LIMIT`.
- **Easy strings**: easy questions only (the easy schedule) and 25 seconds a turn instead of 15;
  both kinds can be started from the room screen, the player's own mode first.
- How it runs: the rules are pure and tested (`src/lib/room.ts`); each room is a SQLite-backed
  Durable Object (`worker/room.ts`, binding `ROOMS`, migration `rooms-v1` in `wrangler.jsonc`),
  with hibernating WebSockets and an alarm for each turn; `POST /api/rooms` makes a room (4-letter
  code) and `/api/rooms/<code>/live` is its WebSocket. A player's seat is a hash of a random key
  kept on their device. A room is forgotten an hour after everyone has left. Screen:
  `src/components/screens/RoomScreen.tsx` (`#room`, `#room/<code>` links), a home card and a menu
  item; the privacy sheet says what a game keeps.

## 18 December 2026: easy mode

- **Easy mode**, one switch in Settings (`settings.easy`, `src/lib/easy.ts`), for newcomers. With it
  on, the daily dive and practice switch to their easy versions:
  - Easy questions only, chosen by rule (`isEasyQuestion`): at least 10 answers graded Layman or
    Student of Knowledge, and never the specialist subjects (`EASY_EXCLUDED`: hadith, usul, tajwid
    and Qur'an-science terms, Arabic grammar, rhetoric and prosody, rijal and matn books). 81
    questions today, in every subject; new ones join when they qualify.
  - Its own daily dive: `npm run schedule` now also freezes an `easy` list in
    `src/data/daily-schedule.json`, and `/api/today` and `/api/dives/<n>` return `easyQuestionIds`.
  - 5 seconds to read and 40 of breath (normal: 3 and 25). Scoring is unchanged.
  - Kept apart: easy daily dives are stored as `easy-<n>`, have their own streak and their own
    everyone-comparison (`?easy=1`; counted in `dive_scores` under the dive number made negative),
    count half towards rank like practice, are not posted to friends' boards, and are marked
    "Easy" in the dive title and share text. The nightly email counts them apart.
  - Switching takes effect from the next dive; a dive under way keeps its mode.
- Fix: a reload's time given back to the breath (18 December) did not work, because reading the
  saved dive dropped the time the page was left. It is kept now, with a test.

## 18 December 2026: the last four retest bugs

- **Phones: the answer bubble is one row** (the answer, cut short with "…", and the metres side by
  side) at the diver's head, so nothing reaches the question card; checked at 360, 390 and 430 px.
- **A reload gives its time back to the breath** (`reloadCredit`, `src/lib/game.ts`): the page notes
  when it is left, and the restored dive adds that time back, at most 5 s per question in all
  (`RELOAD_GRACE_MS`), so reloading cannot buy time to think.
- **English and Arabic answer names have a real space between them**, not only a margin: copied
  text and screen readers no longer run them together ("Bismillah بسم الله").
- **The backup message follows the language**: it is kept as words to say, so switching language
  after a download or restore shows it in the new language.

## 18 December 2026: no promise of a review that won't happen

- The checker's verdicts are final, so the notes under them no longer say "a person will review
  it, so this may change" (English and Arabic), the results list says "checked automatically"
  without "awaiting review", and About the answers says only answers the checker cannot decide
  go to a person. "Saved for a reviewer" stays where it is true: answers that are awaiting review.
- Phones: the answer bubble beside the diver shows one line of the answer (ending in "…"; the card
  shows it in full) and sits a little higher, so its second row, the metres, no longer slips
  behind the question card (retest, 18 December 2026).

## 18 December 2026: English / العربية, small iPhones

- **Small iPhones** (`src/components/useKeyboard.ts`): the compact "keyboard open" layout now needs
  the visible screen to shrink by 150 px while the answer box has focus, instead of "shorter than
  560 px", which an iPhone SE (about 375 × 553 in Safari) met with no keyboard open. The Arabic
  question stays on the card while answering, with the keyboard open (16 px) and on the reveal
  (it was hidden there on phones). Bug fix: on phones 640 px tall or less the answer's bubble beside
  the diver is hidden; it sat half under the stage bar there (seen on an iPhone SE), and the card
  shows the answer. Taller phones keep the bubble left of the diver as the 17 December retest set it.
- **English / العربية interface** (`src/i18n/`): a first-visit choice (`LanguageGate`, saved as
  `settings.language`; players who already have saved settings are asked once too), a picker in
  Settings, and every button, menu, sheet (privacy included, with a note that the English text
  prevails), notice and report line in both languages (`messages.tsx`; TypeScript and
  `messages.test.ts` keep the two in step). Arabic sets `<html lang="ar" dir="rtl">`. The
  questions, answers, validation, scoring, rarity, ranks and timer are untouched: questions show
  in English and Arabic whichever is chosen, answers count in either language with the same
  points. Near-miss notes, checker reasons and sources are still English only. Friends' group
  errors now carry the server's code (`GroupResult.code`) so they can be said in Arabic.
- English text is unchanged apart from the language picker and one sentence in About the
  answers (checked by rendering every screen and sheet before and after).

## 18 December 2026: fixes from the second retest

- **"Leave the dive?" pauses the breath** and hides the question behind a solid panel, until you
  stay (the breath runs on) or leave. It belongs to one question and never carries over to the
  next.
- **"Dive on" is no longer focused for you**, so no Enter, however late, skips a verdict; the
  verdict takes focus instead (for screen readers), and Tab reaches "Dive on".
- **An answer left in the box at the end can only help**: right, it scores; unknown, it is
  checked; wrong, the question ends out of breath as before, not as a wrong answer. Fewer than
  three letters is not judged at all ("Ik").
- **Gemini's replies with a broken character code** (seen: "\u06descriptor" in an Arabic name) are
  read instead of being left for review (`repairEscapes`, `worker/verifier.ts`).
- **A long full name** containing every word of a listed name of two words or more is that
  answer ("Muhammad ibn Abdullah ibn Battuta al-Tanji al-Lawati" for Ibn Battuta). Answers held
  back under the old rule are asked about again by the hourly recheck.
- Phones: the dive's title has a dark plate, so the boat never runs through it; the answer bubble
  is at most two lines.
- Grades: Baybars (Mamluk sultans) 1 → 2; al-Hujurat 5 → 3 and as-Saff 6 → 4 (surahs under 20
  verses); Tashil (tajwid) 5 → 4; Istishab 5 → 4. Minhaj al-Talibin stays Scholar for "a book of
  Shafi'i fiqh", where it is among the best known.

## 18 December 2026: the last content checks settled

- The 18 answers marked `?` are settled and the marks cleared. They were checked against the early
  sirah, the catalogues and Gulf pearling usage. The emigrants to Abyssinia Hisham ibn al-'As,
  Umaymah bint Khalaf (also Umaynah, now accepted) and 'Ayyash ibn Abi Rabi'ah are in Ibn Ishaq's
  list. The book attributions and dates are right. Al-Ghazali's doubtful works, Taha and Yasin, the
  market du'a and the wedding-night prayer stay, with notes saying they are disputed. The pearling
  terms are right.
- Held-back regrades decided: Shurahbil ibn Hasanah (Abyssinia) 6 → 5, Ibn 'Abbas (governors)
  5 → 4, Riqa' (calligraphy) 3 → 4. The rest stay as they were.
- arabic-prosody: Nathr (prose) is no longer an answer but a near miss that says why. Al-Muqtadab
  takes its place at level 6.

## 18 December 2026: an answer typed but not sent is checked when the breath runs out

- The game keeps what is in the answer box (`draft`, `src/lib/game.ts`). When the breath runs out,
  an answer left there is taken as if sent at the last moment: it scores if right, ends the
  question with its explanation if wrong, and goes to the answer checker if unknown (with no
  breath left, the checker's verdict ends the question). An empty box is still "out of breath".
  An answer sent a moment too late is treated the same way. The rules sheet says so.

## 18 December 2026: pages left open survive a deploy

- A page opened before a deploy asks for that version's stylesheet and script, whose names change
  with every build; after the deploy they were gone, and the page showed unstyled (seen on a
  phone). The deploy now uploads the live version's two files alongside the new ones
  (`.github/workflows/deploy.yml`), so an open page keeps working until it is next loaded.

## 18 December 2026: fixes from the 17 December retest

- **The breath holds while you read why an answer wasn't accepted**: 5 seconds (`NOTICE_HOLD_MS`
  in `src/lib/game.ts`), or until you start typing again. The meter shows "Paused" meanwhile.
- **Every wrong answer uses one try.** An answer the checker rejected used to count twice (once
  when sent, once when rejected), so two such answers could end a question while a known near
  miss counted once. Now each wrong answer counts once, checked or not.
- **Back during a question asks first** ("Leave the dive?"): stay, or leave. Leaving a practice
  dive ends it; leaving the daily dive skips the question, and the dive carries on later. The
  breath is not paused by leaving, so a question cannot be looked up elsewhere.
- **Double Enter** no longer skips the verdict: "Dive on" waits 1.2 s (was 0.7 s) and ignores a
  held-down Enter.
- **Phones**: the Answer button takes one tap (pressing it no longer closes the keyboard first);
  the answer bubble sits left of the diver and the depth notes right of it, so they don't overlap;
  the report's moon no longer touches the title; Arabic rank names have room above the English.
- **Easier reading**: questions, answers, notices and the diver's log use Readex Pro instead of the
  pixel font; titles and labels stay pixel.
- Grades: Ginger (plants in the Qur'an) 3 → 2; Mahmud Khalil al-Husari (reciters) 1 → 2.

## 18 December 2026: manual review only for answers the checker is unsure of

The owners want the site to run by itself, with a person needed for 5% of answers or fewer. Since
the Gemini checker started, about 16% of unlisted answers had waited for review, mostly for
reasons that say nothing about the answer:

- **Hourly rechecks.** An answer that waits only because of a glitch (the checker could not be
  reached, replied with nothing usable, or a limit was reached) is asked about again every hour
  (`recheckPending` in `worker/api.ts`, run by `scheduled()` on the new `17 * * * *` trigger), up to
  three tries in all. Only an answer still undecided after that waits for a person.
- **Sure spellings are filed.** When the checker is sure an answer is another way of writing a
  listed one and the two share a real word ("Salahuddeen Ayyubi" for Salah al-Din, "Abu Sufyan ibn
  Harb" for Abu Sufyan), it is filed as that answer without review. Every such spelling had been
  confirmed by the owners. A long answer that merely contains a listed name is still held back,
  so a player cannot talk the checker into crediting a listed answer.
- **Verdicts read leniently**: "Correct", "wrong" and the like count, so fewer replies are unusable.

What reaches the review page now is what the checker itself was unsure of.

## 18 December 2026: answers the checker accepts are final

- They are no longer flagged for review (the owners' decision). What would have flagged one is
  kept on it as a note. The nightly summary email now lists every answer accepted that day, with
  that note, as the log. The review page holds only answers the checker could not decide.
  Accepted answers stay in the database and are merged into `content/` only when an owner asks.

## 18 December 2026: rarity regrades and owners' content decisions

- arabic-time-words: lengths of time (Sanah, Usbu', Sa'ah, Daqiqah, Thaniyah, Qarn, Dahr, 'Am) are
  no longer answers; they are near misses that explain why. Ghasaq is the level 6 answer; the four
  seasons are level 3; Istiwa' and Zawal are confirmed at level 5.
- arabic-islamic-phrases: Sami' Allahu liman hamidah moves to level 3; Subbuhun quddus (Sahih
  Muslim 487) is added at level 6.
- books-rijal: Siyar A'lam al-Nubala' is added at level 1; Mizan al-I'tidal moves to level 2.

- 817 answers in 123 questions change level, the owners' decision after the Gemini rarity
  report (`npm run rarity:grade`). The report flagged 866 answers whose level and Gemini's grade
  were two or more apart; each was reviewed by hand. Most move one step toward Gemini's grade,
  not all the way, because Gemini graded from memory. Examples: the short surahs of Juz' 'Amma
  move from Mufti to Scholar, and specialist terms of hadith and prosody listed as common become
  rarer.
- 31 flagged answers are unchanged, either because they were judged right as they stand or
  because they are left for the owners. All of arabic-time-words is unchanged while its prompt
  question is open.
- 18 answers that would have left a question without a Layman (level 1) or Shaykh al-Islam
  (level 6) answer keep their old level, since every question must span the whole scale.
- Points for these answers change from now on. Scores already saved are untouched. Replaying a
  past daily dive scores the answers at their new levels.

## 17 December 2026: Gemini answer checker, review flags and difficulty grades

- The answer checker can now use Google's Gemini (`worker/gemini.ts`, generateContent by raw
  `fetch`) as well as Claude. `worker/checker.ts` picks: Gemini when `GEMINI_API_KEY` is set,
  unless `CHECKER_PROVIDER` is `anthropic`. New vars `GEMINI_MODEL` (gemini-3.5-flash-lite) and
  `CHECKER_SEARCH` (false: the free tier has no Google Search for Gemini 3+). No key is set yet,
  so the live site still has no checker.
- Both checkers now report a confidence. Without web search only a "high" confidence
  "correct" is accepted; a "low" one is never accepted. Sources for Gemini come from its own
  grounding results only.
- Migration 0004 adds `flagged` and `flag_reason`. An accepted answer graded 5–6, not fully sure
  or without a web source keeps its points but is flagged; the review page lists flagged answers
  first and the tabs count them. Any review decision clears the flag. Answers left for review
  keep the checker's name for them, its 1–6 grade (pre-filled as the rarity) and its confidence.
- Live since 17 December with a Gemini free-tier key. Two early checks hit the Worker's CPU limit
  (error 1102) while reading Gemini's reply; the reply budget is now 1,024 tokens, a bare JSON
  reply is parsed directly, and `extractJson` tries at most 40 openings. Each Gemini check logs
  its reply size, finish reason and tokens (Workers Logs); checker errors are logged too.
- `/api/health` says which service checks answers and whether it searches; the privacy sheet
  names it, and for Gemini says that Google may use what it is sent.

## 17 December 2026: licences; signature answers removed

- **Licences**: code under MIT (`LICENSE`), the question bank under CC BY-NC-SA 4.0
  (`content/LICENSE.md`): `content/`, `src/data/questions.json`, `src/data/daily-schedule.json`.
- **Deploys need approval**: the deploy workflow runs in the GitHub "production" environment,
  which needs the repository owner's approval and only runs from `main`; the Cloudflare token is an
  environment secret, out of reach of any other workflow or branch.
- **Signature answers removed** (owners' decision: the Shaykh al-Islam grade already rewards the
  rarest answers). The `signature:` lines, the parser support, the reveal and share-line parts and
  their tests are gone; old saved dives that carried the mark simply ignore it.

## 17 December 2026: repository public, main protected

- The GitHub repository is now public. `main` requires a pull request with one approving review
  and a passing CI `check` (admin exempt); force pushes and deletion are blocked. Merging deploys
  the site (deploy workflow, now with its Cloudflare secrets set).

## 17 December 2026 (evening): signatures picked, streak saver, Arabic audio, summary email

- **Signature answers picked** for all 146 live questions (`signature:` lines in content/*.txt):
  mostly a level-4 answer with an interesting note, with hand-picked overrides (Ghawwas for the
  pearling words, the hoopoe, Muhammad ibn Maslamah at Badr, Istisqa', Yawm al-Hasrah, Suriname),
  avoiding contested or living figures and the Prophet's opponents. Change any freely.
- **Rarity grading with Gemini** (`npm run rarity:grade`, `scripts/rarity-grade.mjs`): one request
  per question asking for a 1–6 grade per answer (bank content only), cached in `.cache/`, report
  in `reports/rarity-ai-<date>.md` (not committed). Needs GEMINI_API_KEY in `.dev.vars`.
- **Streak saver**: one missed day is forgiven if no other was in the 30 dives after it; two in a
  row end the streak (`dailyStreakInfo` in src/lib/stats.ts); the home screen says when it was used.
- **Week's best diver** on every group board (most points over the last 7 daily dives).
- **Hear it in Arabic**: a 🔊 button by a revealed answer's Arabic name, using the device's own
  Arabic voice (Web Speech; shown only when the device has one; nothing is sent).
- **Owners' daily summary email** (`worker/summary.ts`, `scheduled()` in worker/index.ts, cron
  20:00 UTC, `send_email` binding MAILER): plays, checks, new answers, what waits for review,
  group activity; counts only. To MAIL_FORWARD_TO (verified Email Routing addresses), from
  summary@ghawwas-al-ilm.co.uk. `"SUMMARY_EMAIL": "off"` in vars stops it.
- **Auto-deploy from GitHub** (`.github/workflows/deploy.yml`): on every push to main, checks,
  migrations, deploy, health check. Skips until the repository secrets CLOUDFLARE_API_TOKEN and
  CLOUDFLARE_ACCOUNT_ID are set.
- "Taaghut" (At-Taghut) allowed by the owners for the named-in-the-Qur'an question (level 3).
- "Al-Nawawi" (and "Sharh al-Nawawi", "Imam Nawawi") now counts as his Sharh Sahih Muslim for the
  hadith-commentaries question, as agreed for Ibn Kathir.

## 17 December 2026: friends' groups

- **Dive with friends** (home screen card, `src/components/friends/Friends.tsx`): make a private
  group or join one with an 8-character code or an invite link (`/?group=CODE`), with a nickname.
  Each finished daily dive posts its total to every group once (`src/lib/groups.ts`); the results
  screen shows "Your groups on Dive #n" (today's points and the last 7 dives).
- Server: `worker/groups.ts`, routes under `/api/groups` in `worker/api.ts`, migration 0005
  (`groups`, `group_members`, `group_scores`). No accounts: a member's secret stays on their device
  (stored as a SHA-256), only daily dives count (today's or yesterday's), the first total per dive
  counts, scores older than 60 dives are deleted, leaving deletes the member's nickname and
  scores, and an empty group is deleted. Limits: 5 groups made per address a day, 20 joins an
  hour, 50 members a group, 10 groups a device. The privacy sheet says all this.

## 17 December 2026: rarity check, signature answers, reviewed answers merged

- **Rarity check** (`npm run rarity:check`, `scripts/rarity-check.mjs`, logic in
  `src/lib/rarityCheck.ts`): looks each answer up on English Wikipedia (search plus 60-day page
  views, one call per answer, cached in `.cache/`), ranks a question's answers by views, maps them
  onto the question's own mix of levels and reports answers two or more levels off, in
  `reports/rarity-<date>.md`. A title must share most distinctive words with the answer, so a
  search that lands elsewhere is ignored. `--live` also places the answers the checker accepted
  or reviewers verified (read from D1). Advisory only: nothing is changed.
  **First full run (17 December): too noisy to act on.** 941 of 3,577 answers with an article came
  out two or more levels off, mostly because searches land on the wrong article ("Lion" the
  animal, "Al-Mani'" on Mani the prophet, "Maryam" on the given name) and because English fame is
  not quiz recall. The report is not committed. Next step proposed: grade each question's answers
  1 to 6 with Gemini (free tier, one call per question) and compare that with the bank instead.
- **Signature answers**: `signature: <answer id or exact text>` in a question block (the build
  refuses one that is not an answer). Finding it shows "The signature answer!" in the reveal, a ✨
  in the share line (`RoundResult.signature`); otherwise the reveal names it with the answers that
  would have counted. No question has one yet: the owners pick them.
- **Reviewed answers merged into the content files**: 11 answers verified on 17 December (reciters,
  tajwid, inheritance, Arabic words, books) are now curated answers (`npm run review:merge`).
- The reveal for an answer the checker accepted now says "by the AI answer checker" (it no longer
  claims a web search, which the free Gemini tier does not do).

## 17 December 2026: fixes from the bug hunt (16 December)

- **Arabic text**: Arabic now uses Readex Pro (drawn for Arabic reading) instead of the Reem
  Kufi display face, which ran words together and misplaced vowel marks; Reem Kufi is kept for
  short titles. Letter spacing is never applied to Arabic, and the pixel fonts fall back to
  Readex Pro for Arabic letters. Typed answers are quoted as “<bdi>…</bdi>” (`Typed` in
  DiveParts), so Arabic no longer flips the quotation marks (”المغرب“).
- **Matching**: a word right after an article is a word, even when it looks like one, so
  "al-'As" keeps 'As: "Amr bin al-Aas" is accepted (and a bare "Amr ibn" no longer equals him).
  Muhammad ibn Maslamah added to Badr; صلاة is a stopword for the voluntary-prayers question
  (صلاة الاستسقاء); the "Tahdhib" and "Tadhhib" short aliases are gone (they settled an
  ambiguous "Tahdhib" on one book).
- **Wrong answers can be retried** while breath remains: a near miss or a checker rejection
  shows its reason and leaves the box open. Each question takes `MAX_UNLISTED_TRIES` (3) tries
  that are not accepted; the third ends it (wrong: not accepted; unlisted: kept for review).
  Skip after a wrong answer ends the question with that answer and its explanation. How to play
  says so, and that the breath pauses only while the checker is checking.
- **Resume**: practice and replay dives are saved like daily ones and resume after a reload
  (for 6 hours). The home screen shows "Your dive is under way" with the breath left and Back
  to the dive / Leave it, so the back button no longer leaves a dive running out of sight.
- **Double Enter**: "Dive on" takes a press only 0.7 s after the verdict appears.
- **Long answers**: a character counter from 65 of 80 characters; the sinking label wraps.
- **Display**: rank names stack under the Arabic titles on phones (no overlap with points);
  the breath announcement for screen readers says 10 and 5 seconds only at those moments;
  points are given to screen readers without the count-up; progress squares have labels and a
  miss is a red cross (Layman's grey looked like a miss).
- **Gemini busy (503)**: free-tier calls are turned away when Google is busy ("high demand").
  The checker now tries the model again once after 0.7 s, then `GEMINI_FALLBACK_MODEL`
  (gemini-3.1-flash-lite) once, within the same time limit; only then is the answer saved for
  review.
- **Checker limits widened** now that checks are free: 60 per address an hour (was 20), 500 a
  day (was 100), 120 unlisted answers per address an hour (was 60).
- Not changed, agreed by the owners on 17 December: "Taj" (Taj Mahal) and "Ibn Kathir" for "a tafsir
  by its title" are deliberate aliases; the tester's rarity regrades (Minhaj al-Talibin, al-Husary,
  al-Wasitiyyah up; Safar, ginger down; al-Layth ibn Sa'd, Tuhfat al-Ahwadhi up) wait for the
  rarity check, because the game promises a rarity never changes once set.

## 17 December 2026: past dives

- The home screen lists past daily dives (`ArchiveCard`, newest first, seven then "Show all") with
  your best score on each. Replaying one fetches it from `/api/dives/<n>` and plays it as practice
  (`replayOf` on the dive record): it never touches the streak or the daily score tally.

## 16 December 2026: "Deeper than X% of divers"

- Finished daily dives are counted anonymously: `dive_scores` (migration 0003) holds only
  dive number, points total and a count. `POST /api/dives/<n>/score` (today's or yesterday's
  dive; 6 per address per dive per day) and `GET /api/dives/<n>/scores` (worker/scores.ts).
  The browser sends each daily dive once (`ghawwas.scores-sent.v1` in localStorage).
- Results of a daily dive show "Everyone on Dive #n": the real spread once 30 divers have
  finished (`MIN_REAL_PLAYS`), before that an exact estimate from the dive's own answer levels
  (src/lib/crowd.ts: 25% miss rate, players pulled towards the best-known answers).
- Privacy sheet says so.

## 16 December 2026: the day comes from the server

- The website asks `GET /api/today` which dive is open (worker/daily.ts). Days turn at midnight
  UK time (Europe/London, BST in summer), the same moment for everyone. A changed device clock
  can't open tomorrow's dive, and the frozen schedule (`src/data/daily-schedule.json`) is read
  only by the server, so the dives to come are no longer in the game's code (the bundle shrank
  from 420 KB to 371 KB). `GET /api/dives/<n>` returns a dive that has opened (for the archive).
- The offline copy of the game (`build:standalone`) has no server: it uses the device clock and
  deals the questions itself, as before. The website build is marked `GHAWWAS_BUILD=site`.
- Content: Istiwa' and Zawal added to the Arabic time words (flagged `?`); the lengths of time in
  that question (Daqiqah, Thaniyah, Qarn) and 'Am's level are flagged: the prompt asks for "a
  time of day, a day, a month or a season" (owners to decide).

## 16 December 2026: "Did you mean …?"

- When an answer isn't on the list but lines up word by word with one listed name of two or more words
  (each word a small typo, link words like ibn/bint optional), the game asks "Did you mean …?". Yes counts
  that answer (method `suggested`); no carries on as before (kept for review, or sent to the checker).
  The breath timer keeps running while the player decides. `suggestAnswer` in `src/lib/validation.ts`.
- Deliberately strict: never across different people who share most of a name ('Abdullah ibn Zayd is not
  'Abdullah ibn Mas'ud). Measured on the bank: 0 wrong suggestions in 134,220 tries of other questions'
  answers; about 300 live answers get a suggestion for a typical misspelling.

## Things to know before you change anything

- **Database:** new migration `worker/migrations/0002_reviewed_by.sql`. Run `npm run db:migrate`
  before deploying this version to a database that already exists.
- **Worker name** is now `ghawwas-al-ilm` (was `play`), matching DEPLOYMENT.md. A Worker already
  deployed as `play` is not renamed: deploying makes a new Worker, and the old one can be deleted.
- **New setting** in `wrangler.jsonc`: `SUBMIT_PER_IP_HOURLY` (default 60).
- **Daily dives are frozen** in `src/data/daily-schedule.json`. `src/lib/daily.ts` reads it
  instead of dealing questions on the fly. After retiring a question, or every few months, run
  `npm run schedule`; `npm run check` fails if a coming day uses a retired question.
- **Node 22.6 or newer** (the schedule script uses Node's TypeScript stripping).
- **New files for agents and setup:** `AGENTS.md` (`CLAUDE.md` loads it), this changelog,
  `NEXT-STEPS.md` (status and open items), `npm run setup:cloudflare`.
- **Tests:** 205 unit tests and extended browser tests. CI runs everything on every push
  (`.github/workflows/ci.yml`).

## Fixes (`bd6ad0f`)

- **Review queue:** answers kept without the checker never reached reviewers. They are now
  queued on the device (`answersToQueue` in `src/lib/game.ts`, `GameProvider.tsx`) and sent when
  the API is up. Sending is single-flight (`sendQueuedAnswers` in `src/lib/remote.ts`).
- **Archive flooding:** per-address hourly limit on unlisted answers before anything is written
  (`worker/api.ts`, 429 `too_many_answers`). The game keeps the answer and says it will be sent later.
- **Checker daily cap** is now reserved atomically (`reserveCheck`), so parallel requests cannot
  overshoot it.
- **Checker replies** (`worker/verifier.ts`): `max_tokens` 4096 (thinking counts against it),
  `refusal`/`max_tokens`/`pause_turn` read as "uncertain", paused turns continued up to twice,
  timeouts 22 s on the Worker and 26 s in the game.
- Limit and outage messages are no longer stored as an answer's verdict for everyone.
- "Another way of writing a listed answer" needs a close spelling or a source, otherwise it waits
  for a reviewer.
- Request body size capped while reading; the export timestamp comes from the injected clock.

## Loose ends (`6bdd97a`, `3aaef8f`)

- Worker renamed; frozen daily schedule (`scripts/daily-schedule.mjs`, `src/lib/dailyDeal.ts`).
- Home screen copy no longer says rarity depends on how players answer.
- `.gitattributes` (LF line endings); npm `allowScripts` for esbuild and workerd.
- GitHub Actions CI.

## Reviewer tools (`63f55e4`, `a5d3a6d`)

- API: filter answers by question and text search, paging (`total`, `offset`), bulk verify/reject
  (`POST /api/admin/answers/bulk`, up to 50), decisions record the reviewer (`reviewed_by`;
  Cloudflare Access email or the typed name), stats over 30 days, export includes the verified
  entries.
- Review page (`review-app/`): question filter, search, reviewer name, checkboxes with a bulk bar,
  "Show more", a checker cost table.
- `npm run review:merge -- <export.json> [--dry-run]` adds verified answers to `content/*.txt` at
  their rarity.
- Errors in players' browsers are reported to `POST /api/client-error` and written to the
  Worker's logs (message, stack, path; nothing typed; rate-limited).

## Features (`65de4bf`)

- **Practice by subject:** a Subject select on the Practice card.
- **Challenge links** (`src/lib/challenge.ts`): a report can copy a link carrying the question ids
  and the score; the friend sees a challenge card, and their report compares scores. Today's
  daily dive cannot be shared.
- **Privacy sheet** in the menu, describing what is stored and sent.

## Handover (`141c939`, `2ee071d`)

- `AGENTS.md`, `CLAUDE.md`, `npm run setup:cloudflare`, accounts and steps in `NEXT-STEPS.md`.
- Code is on GitHub: `huzi-ctrl/ghawwas-al-ilm` (private).
- Live on Cloudflare (D1 database created, migrations 0001–0002 applied, reviewer token and salt set). The answer checker is off (no API key).
- Live at https://ghawwas-al-ilm.co.uk (and `www.`), attached to the Worker as custom domains. The workers.dev address and preview URLs are off (`workers_dev: false`), so the domain is the only address.
- `www.` permanently redirects to `ghawwas-al-ilm.co.uk` (Cloudflare Redirect Rule, keeps path and query).
- `privacy@ghawwas-al-ilm.co.uk`: Email Routing → the Worker's new `email()` handler (`worker/mail.ts`), forwarded to the
  `MAIL_FORWARD_TO` secret. The Privacy sheet now names it.
- Review page and admin API locked with Cloudflare Access (one-time email code, both owners only). Decisions are now
  recorded under the signed-in address.
- CI actions moved to v5 (GitHub retired Node 20 for actions).
