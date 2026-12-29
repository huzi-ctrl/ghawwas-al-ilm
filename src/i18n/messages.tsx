// Every piece of interface text, in English and in Arabic (the Urdu is in ur.tsx). The questions and
// their answers are not here: in English and Arabic they stay bilingual and identical, and in Urdu
// they come from content/urdu/ (src/lib/urdu.ts).
//
// `en` is the reference: `ar` and `ur` must have exactly the same keys (TypeScript checks it, and
// src/i18n/messages.test.ts checks no Arabic or Urdu string is empty). Values are strings or small
// functions; a few return JSX where the sentence holds emphasis or a quoted answer.

import type { ReactNode } from "react";
import type { TitleId } from "@/config/rules";
import type { StageId } from "@/config/rules";
import { reasonInArabic, type ReasonArgs } from "./reasons";
import { ur } from "./ur";

export type Lang = "en" | "ar" | "ur";

const num = (n: number) => n.toLocaleString("en-GB");

/** An Arabic count with its noun in the right form: 1, 2, 3–10, and 11 or more (and 0). */
/** The server's stock reasons for an answer awaiting review: the Arabic notice says the same in Arabic, so they are not repeated in English. */
const GENERIC_PENDING_REASONS = new Set(["Saved for a reviewer to check.", "Could not be confirmed: saved for a reviewer."]);

export function arCount(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${num(n)} ${few}`;
  return `${num(n)} ${many}`;
}

export const en = {
  lang: "en" as Lang,
  dir: "ltr" as "ltr" | "rtl",
  /** Ends a sentence put together from parts. */
  fullStop: ".",
  locale: "en-GB",

  // ── Numbers and units ──
  num,
  metres: (m: number) => `${num(Math.round(m))} m`,
  pts: (n: number) => `${num(n)} pts`,
  secs: (s: number) => `${s}s`,

  // ── Language choice ──
  chooseTitle: "Choose your language",
  chooseHint: "This sets the buttons, menus and help. Questions appear in English and Arabic, and you can answer in either. Choose Urdu to have the questions in Urdu too.",
  languageLabel: "Language",
  languageHint: "The language of buttons, menus and help. Questions stay in both English and Arabic, except in Urdu, where the questions are in Urdu too.",

  // ── Top bar and menus ──
  menu: "Menu",
  soundEffects: "Sound effects",
  settings: "Settings",
  close: "Close",
  home: "Home",
  backToYourDive: "Back to your dive",
  todaysResults: "Today’s results",
  startDive: (n: number) => `Start dive #${n}`,
  todaysDive: "Today’s dive",
  practiceDive: "Practice dive",
  leavePractice: "Leave this practice dive",
  howToPlay: "How to play",
  ranksAndGrades: "Ranks and grades",
  aboutTheAnswers: "About the answers",
  dailyStillOpen: "Today’s dive is still open. Finish it to start a practice dive.",
  gameNav: "Game",

  // ── Settings ──
  on: "On",
  off: "Off",
  soundHint: "Short 8-bit sounds for the countdown and your answers.",
  screenLines: "Screen lines",
  screenLinesHint: "Faint lines across the screen, like an old monitor.",
  arabicPrompts: "Arabic prompts",
  arabicPromptsHint: "Show each question in Arabic under the English.",
  easyMode: "Easy mode",
  easyModeHint: (read: number, answer: number) =>
    `For newcomers: the daily dive and practice ask only questions with many well-known answers, with ${read} seconds to read and ${answer} of breath. Easy dives have their own daily dive, streak and comparison, and count half towards your rank. It takes effect from your next dive.`,
  easyDiveNumber: (n: number | null) => `Easy dive #${n}`,
  easyTag: "Easy",
  modeTitle: "How would you like to start?",
  modeEasyHint: (read: number, answer: number) => `New to this? Questions with many well-known answers, ${read} seconds to read and ${answer} to answer.`,
  normalMode: "Normal mode",
  modeNormalHint: (read: number, answer: number) => `All questions, hard ones too, with ${read} seconds to read and ${answer} to answer.`,
  modeNote: "Easy dives count half towards your rank and do not appear on friends’ boards. You can change this at any time in Settings.",
  room: {
    title: "Halaqa: dive together, live",
    intro:
      "Sit your friends in a halaqa, a circle of 2 to 10. Everyone gets the same question at the same time and answers in private, with three tries. Rarer correct answers score more, and the three quickest correct answers earn a speed bonus (+15, +10, +5). After the last question, the highest total wins. Each halaqa is private: share its code with friends.",
    menu: "Halaqa with friends",
    yourName: "Your name in the game",
    namePlaceholder: "Amina, Bilal…",
    make: "Start a halaqa",
    codeLabel: "Halaqa code",
    codePlaceholder: "ABCD",
    join: "Join",
    roomCode: (code: string) => `Halaqa ${code}`,
    copyLink: "Copy the halaqa's link",
    linkCopied: "Link copied",
    settingsTitle: "Game settings",
    questionsSetting: "Questions",
    secondsSetting: "Time for each question",
    seconds: (n: number) => `${n} s`,
    kindSetting: "Which questions",
    allQuestions: "All",
    easyQuestions: "Easy",
    settingsSummary: (questions: number, seconds: number, easy: boolean) =>
      `${questions} questions, ${seconds} seconds each, ${easy ? "easy questions only" : "all questions"}.`,
    onlyHostSettings: "The host chooses the settings.",
    lobbyText: (n: number, min: number) => (n < min ? `Waiting for divers: at least ${min} are needed.` : `${n} divers ready. The host starts when everyone is in.`),
    start: "Start the game",
    hostStarts: "The host starts the game.",
    questionOf: (n: number, total: number) => `Question ${n} of ${total}`,
    answerPlaceholder: "Your answer",
    send: "Answer",
    triesLeft: (n: number) => `${n} ${n === 1 ? "try" : "tries"} left`,
    wrongTry: (text: string) => `${text} isn't right.`,
    unsure: (text: string) => `We couldn't confirm ${text}, so it can't score here. It counts as a try.`,
    tooSlow: (text: string) => `${text} couldn't be checked in time, so it counts as a try.`,
    checking: "Checking your answer…",
    youAnswered: (text: string, detail: string) => `Your answer: ${text} (${detail}). Waiting for the others…`,
    outOfTries: "No tries left on this question. Waiting for the others…",
    timeUp: "Time's up!",
    statusDone: "answered",
    statusTyping: "typing…",
    statusThinking: "thinking",
    revealTitle: (n: number) => `Answers to question ${n}`,
    noAnswer: "no answer",
    gradePoints: (grade: string, points: number) => `${grade}, +${points}`,
    speedBonus: (n: number) => `speed bonus +${n}`,
    nextIn: (seconds: number, last: boolean) => (last ? `Final scores in ${seconds}…` : `Next question in ${seconds}…`),
    nextNow: (last: boolean): string => (last ? "Show the final scores" : "Next question"),
    points: (n: number) => `${n} pts`,
    you: "(you)",
    host: "host",
    away: "away",
    winner: (name: string) => `${name} wins!`,
    youWin: "You win!",
    tie: (names: string) => `A tie: ${names}!`,
    finalScores: "Final scores",
    rematch: "Play again",
    leave: "Leave the halaqa",
    reconnecting: "Reconnecting…",
    errors: {
      full: "This halaqa is full (10 divers).",
      started: "This game has already started. Wait for the next one, or start a halaqa.",
      no_name: "Choose a name first.",
      not_host: "Only the host can do that.",
      too_few: "At least 2 divers are needed.",
      no_questions: "No questions could be dealt. Try again.",
      no_room: "There is no halaqa with that code (one is forgotten an hour after everyone has left).",
      offline: "Couldn't reach the server. Check your connection and try again.",
      too_many_rooms: "Too many halaqas started from here this hour.",
      other: "That didn't work. Try again.",
    } as Record<string, string>,
  },
  shareEasy: " (easy mode)",
  yourDivesHere: "Your dives on this device",
  nothingSaved: "Nothing saved yet. Your dives stay in this browser; there is no account.",
  divesSaved: (n: number) => `${n} ${n === 1 ? "dive" : "dives"} saved in this browser. There is no account.`,
  deleteConfirm: (n: number) => `Delete all ${n} dives, today’s result, your streak and your rank progress?`,
  deleteMyDives: "Delete my dives",
  keepThem: "Keep them",
  backupTitle: "Back up your progress",
  backupHint: "Your dives and rank live only in this browser. Download a backup to move them to another device or browser.",
  downloadBackup: "Download backup",
  restoreFromFile: "Restore from a file",
  backupSaved: "Backup saved. Keep the file somewhere safe.",
  backupNotSaved: "The backup was not saved.",
  backupCantSave: "This view can't save files. Open the game in a browser to download a backup.",
  backupDownloaded: "Backup downloaded. Keep the file somewhere safe.",
  restored: (n: number) => `Restored ${n} ${n === 1 ? "dive" : "dives"} from the backup.`,
  backupUnreadable: "That file could not be read as a backup.",
  backupErrors: {
    not_backup: "This file is not a Ghawwas al-Ilm backup.",
    bad_dives: "The dives in this backup could not be read.",
    bad_rank: "The rank progress in this backup could not be read.",
  } as Record<"not_backup" | "bad_dives" | "bad_rank", string>,

  // ── Home ──
  tagline: "Seven questions with many right answers. The rarer your answer, the deeper you dive, and the finer the pearl you bring up.",
  continueToday: "Continue today’s dive ▼",
  todaysReport: "Today’s diving report",
  beginDescent: "▼ Begin descent ▼",
  today: "Today",
  todayDate: (date: string) => `Today, ${date}`,
  findingToday: "Finding today’s dive…",
  diveNumber: (n: number | null) => `Dive #${n}`,
  dailyOnQuestion: (round: number, total: number) =>
    `You are on question ${round} of ${total}. Your breath kept running while you were away.`,
  dailyDone: (depth: string, points: number): ReactNode => (
    <>
      Done: you reached <strong className="depth-text">{depth}</strong> with {points} points.
    </>
  ),
  answersByGradeAria: "Your answers by grade",
  noPoints: "No points",
  dailyIntro: (q: number, read: number, answer: number) =>
    `${q} questions, the same for everyone today. ${read} seconds to read, ${answer} seconds of breath to answer. One dive a day.`,
  finishPracticeFirst: "Finish your practice dive first.",
  streak: (n: number) => `Streak: ${n} ${n === 1 ? "day" : "days"}`,
  practiceTitle: "Practice dives",
  practiceText: (count: number) => `As many as you like, from all ${count} questions or one subject. They count half towards your career rank.`,
  continuePractice: "Continue practice dive",
  finishTodayFirst: "Finish today’s dive first.",
  gradesTitle: "How far an answer takes you",
  gradesNote:
    "An answer’s grade comes from how rare it is, judged once for every answer: the same answer always earns the same grade. A wrong answer, or none, scores nothing. The titles are game labels for rarity, not qualifications.",
  stagesTitle: "The sea and its pearls",
  legendary: "legendary",
  stagesNote:
    "Your score decides how deep you go (10 m a point), and the deepest stage you reach decides the pearl you surface with. Five are real grades of Gulf pearl; Durrat al-ʿIlm is a legend made up for this game.",
  eachQuestion: "Each question",
  step1: (s: number) => `Read it: ${s} seconds.`,
  step2: (s: number) => `Type one answer, in English, transliteration or Arabic, before your breath runs out: ${s} seconds.`,
  step3: "Sink by its grade, and dive on to the next question.",
  fullRules: "Full rules",
  draftNote:
    "The questions are drafts with a source for every answer, awaiting review by scholars. An answer missing from our list is never marked wrong for that alone: it is checked, or kept for a person to review.",

  // ── Dive screen ──
  noDiveUnderWay: "No dive under way",
  backToBoat: "Back to the boat",
  diveIsOver: "This dive is over",
  seeYourReport: "See your diving report",
  aboard: "Aboard the dhow",
  overTheSide: "Over the side!",
  srResult: (title: string, points: number) => `${title} answer, ${points} points.`,
  youReach: "You reach",
  depth: "Depth",
  points: "Points",
  questionOf: (n: number, total: number) => `Question ${n} of ${total}`,
  toNextStage: (metres: string, stage: string) => `${metres} to ${stage}`,
  deepestStage: "The deepest stage of all",
  progressNextStage: "Progress to the next stage",
  opensInAria: (s: number) => `Answer box opens in ${s}`,
  readQuestion: (s: number) => `Read the question. The answer box opens in ${s} seconds.`,
  secondsLeft: (s: number) => `${s} seconds left`,
  paused: "Paused",
  breath: "Breath",
  breathLeftAria: (s: number) => `${s} seconds of breath left`,
  keepThisAnswer: "Keep this answer",
  skip: "Skip",
  yourAnswer: "Your answer",
  getReady: "Get ready…",
  tryDifferentPlaceholder: "Try a different answer",
  typeYourAnswer: "Type your answer",
  answer: "Answer",
  /** Why an answer was or wasn't accepted, in this language (see reasonInArabic). */
  // English shows the checker's own sentence; the Arabic version translates (see reasonInArabic).
  reason: (...[reason]: ReasonArgs): string | null => reason ?? null,
  /** A near miss's note from the question files: written in English, with Arabic and Urdu versions. */
  nearMissNote: (...[note]: [note: string, noteAr?: string | null, noteUr?: string | null]): ReactNode => note,
  ambiguousNotice: (typed: ReactNode, books: ReactNode): ReactNode => (
    <>
      {typed} could be more than one book: {books}. Be more specific about the author.
    </>
  ),
  wrongNotice: (typed: ReactNode, reason: ReactNode): ReactNode => (
    <>
      {typed} isn&rsquo;t right.{reason ? <> {reason}</> : null} Try another answer while you still have breath.
    </>
  ),
  notOnListNotice: (typed: ReactNode, reason: string | null, online: boolean): ReactNode => (
    <>
      {typed} isn&rsquo;t on our list yet.{" "}
      {reason ??
        (online
          ? "It is saved for a reviewer to check, so it won't count as wrong."
          : "This copy of the game can't check it, so it won't count as wrong.")}{" "}
      Try another answer, or keep this one.
    </>
  ),
  checking: (typed: ReactNode): ReactNode => (
    <>
      Checking {typed} with the answer checker. Your breath is paused.
    </>
  ),
  suggestNotice: (typed: ReactNode, suggestion: ReactNode): ReactNode => (
    <>
      {typed} isn&rsquo;t on our list. Did you mean {suggestion}?
    </>
  ),
  suggestYes: "Yes, that one",
  suggestNo: "No, I meant what I typed",
  answerCount: (n: number, max: number) => `${n} / ${max} characters`,
  hearArabicAria: (text: string) => `Hear "${text}" in Arabic`,
  hearArabicTitle: "Hear it in Arabic",
  pipScored: (title: string, points: number) => `${title}, ${points} points`,
  pipPending: "kept for review",
  noPointsLower: "no points",
  pipNow: "now",
  pipToCome: "to come",
  pipLabel: (i: number, label: string) => `Question ${i}: ${label}`,
  awaitingReview: "Awaiting review",
  skipped: "Skipped",
  outOfBreath: "Out of breath",
  notAccepted: "Not accepted",
  gradeLine: (description: string, points: number, metres: string) => `${description}: ${points} points, sinking ${metres}.`,
  youTyped: (typed: ReactNode, method: string | null | undefined): ReactNode => (
    <>
      You typed {typed}
      {method === "close"
        ? ", a close spelling."
        : method === "suggested"
          ? ", and said you meant this."
          : method === "keyword"
          ? ", which describes it."
          : method === "fuller"
            ? ", a fuller form of the name."
            : "."}
    </>
  ),
  pendingOnline: "It isn’t on our list and could not be checked yet, so it is saved for a reviewer. It is not counted as wrong.",
  pendingOffline: "It isn’t on our list, and this copy of the game can’t check it. It is not counted as wrong.",
  verdictVerified: "Not on the curated list, but confirmed by a reviewer.",
  verdictReviewerRejected: "A reviewer has ruled this answer out.",
  verdictAiAccepted: "Checked automatically by the AI answer checker.",
  verdictAiRejected: "Ruled out by the automatic checker (AI).",
  moreAboutAnswer: "More about this answer",
  answersThatWouldHaveCounted: "Answers that would have counted",
  source: (s: string): ReactNode => (
    <>
      Source: <bdi>{s}</bdi>
    </>
  ),
  flaggedAnswer: "This answer is marked for a reviewer to check before it is relied on.",
  rarerDeeper: "Rarer answers that would have taken you deeper:",
  wouldHaveCountedColon: "Answers that would have counted:",
  surfaceWithPearl: "Surface with your pearl",
  diveOn: "Dive on",
  fromDiversLog: "From the diver's log",
  pressure: (n: number) => `Pressure ${num(n)}× the surface`,

  // ── Diving report ──
  noReportYet: "No dive to report yet",
  finishToReport: "Finish a dive and its report will appear here.",
  divingReport: "Diving report",
  reportTotal: (points: number, depth: number): ReactNode => (
    <>
      <span className="res-points">{points}</span> points, <span className="res-depth">{num(depth)} m</span> down
    </>
  ),
  yourAnswersByGrade: "Your answers by grade",
  uniqueNote: "Unique valid answers are correct answers you had not given in your earlier dives on this device.",
  milestones: "Milestones",
  diveAgain: "Dive again (practice)",
  yourCareerRank: "Your career rank",
  howFarEach: "How far each answer took you",
  yourAnswers: "Your answers",
  surfacedWith: "You surfaced with",
  broughtUp: "You brought up",
  noPearl: "No pearl",
  realPearlGrade: "A real Gulf pearl grade",
  legendaryTag: "Legendary: fictional, found only in this game",
  foundAt: (depth: string, stage: ReactNode): ReactNode => (
    <>
      Found at {depth}, in {stage}.
    </>
  ),
  scoreDecided: (points: number) => `Your score of ${points} decided the pearl.`,
  morePointsFor: (needed: number, pearl: string) => `${needed} more ${needed === 1 ? "point" : "points"} would have brought up ${pearl}.`,
  noPearlRarer: "No pearl is rarer.",
  pearlsByPoints: "Pearls by total points",
  scholarlyTitle: "Your scholarly rank",
  scholarlyAverage: (counted: number, average: string, title: string) =>
    `Your ${counted === 1 ? "answer that scored was" : `${counted} answers that scored averaged`} grade ${average} of 6, nearest to ${title}.`,
  scholarlyNone: "None of your answers scored this dive, so there is no scholarly rank to give.",
  scholarlyScaleAria: "Scholarly ranks by average grade",
  scholarlyFine:
    "Each answer that scored counts by its grade, from 1 for Layman to 6 for Shaykh al-Islam; misses and answers awaiting review are left out. The average is rounded to the nearest title, halves up. Titles are game labels, not qualifications.",
  gradeTableCaption: "Answers and points by grade",
  grade: "Grade",
  answers: "Answers",
  each: (n: number) => `${n} each`,
  total: "Total",
  factSubmitted: "Answers submitted",
  factCorrect: "Correct answers",
  factUnique: "Unique valid answers",
  factPending: "Awaiting review",
  factDepth: "Depth reached",
  factStage: "Deepest stage",
  stagesOfSea: "Stages of the sea",
  chartAria: (points: number, max: number) => `Your score of ${points} on a scale of 0 to ${max}, against your other dives on this device`,
  you: "YOU",
  chartFirst: "Your first dive on this device. Each dive you finish adds to this chart.",
  chartNotDeeper: (others: number) => `Not deeper than any of your other ${others} ${others === 1 ? "dive" : "dives"} on this device yet.`,
  chartDeeper: (percent: number, others: number) => `Deeper than ${percent}% of your other ${others} ${others === 1 ? "dive" : "dives"} on this device.`,
  diveLogAria: (summary: string) => `How far each answer took you. ${summary}.`,
  diveLogItem: (i: number, title: string | null, metres: string) => (title ? `${i}: ${title}, ${metres}` : `${i}: no points`),
  logMetres: (m: number) => (m === 0 ? "0 m" : m === 1000 ? "1 km" : `${m} m`),
  awaitingNotWrong: "Awaiting review: not counted as wrong",
  checkedAuto: " (checked automatically)",
  noAnswer: "No answer",
  details: "Details",
  youTypedPlain: (typed: ReactNode): ReactNode => (
    <>
      You typed {typed}.
    </>
  ),
  rarerAnswers: "Rarer answers: ",
  answersCountedInclude: "Answers that counted include ",
  pointsAria: (n: number) => `${n} points`,
  nextDiveOpens: (n: number) => `Dive #${n} opens in`,
  copied: "Copied",
  copyResult: "Copy result",
  resultReadyAria: "Your result, ready to copy",

  // ── Share text (pasted into chats) ──
  shareTitleDaily: (n: number) => `Ghawwas al-Ilm غوّاص العلم, Dive #${n}`,
  shareTitlePractice: "Ghawwas al-Ilm غوّاص العلم, practice dive",
  shareDived: (metres: string, points: number, max: number) => `I dived ${metres}: ${points} of ${max} points.`,
  shareEmpty: "I came up with an empty shell.",
  sharePearl: (name: string, real: boolean) => `I brought up a ${name} pearl${real ? "" : " (a legendary pearl)"}.`,
  shareRank: (title: string, average: string) => `Scholarly rank: ${title} (average grade ${average} of 6).`,
  shareNoRank: "No scholarly rank: none of my answers scored.",

  // ── Ranks ──
  progressNextRank: "Progress to the next rank",
  ofPointsTo: (points: number, threshold: number, title: ReactNode): ReactNode => (
    <>
      {num(points)} of {num(threshold)} points to {title}
    </>
  ),
  highestRank: (points: number) => `The highest rank. ${num(points)} points.`,
  howRanksWork: "How ranks work",
  newRank: "New rank: ",
  rankAdded: (n: number) => `This dive added ${num(n)} rank points.`,
  rankAddedNone: "This dive added no rank points.",
  practiceHalf: (cap: number) => `Practice dives count half, up to ${cap} a day.`,
  practiceUsedUp: (cap: number) => `Today's practice allowance of ${cap} is used up; tomorrow's dive counts in full.`,
  rankStart: "Start",
  rankRules: (cap: number): ReactNode => (
    <>
      Every finished dive adds rank points. Today&rsquo;s dive adds its full score; a practice dive adds half its score, and practice can
      add at most {cap} points a day. Each step is much longer than the one before: <span lang="ar">شيخ الإسلام</span> takes months of daily dives.
    </>
  ),
  rankThreeThings:
    "The same six titles name three separate things. An answer’s grade says how rare that answer is. A dive’s rank comes from that dive’s total points. Your career rank, here, grows with every dive you finish. A rare answer does not change your career rank by itself.",
  rankDisclaimer:
    "These are playful game titles, not religious qualifications. Reaching one does not make anyone a scholar, a mufti or an authority on anything.",

  // ── How to play ──
  rule1: (q: number) =>
    `You start aboard the dhow. Each dive has ${q} questions, each with many right answers: 3 seconds to read, then 25 seconds of breath to type one answer. You can skip a question.`,
  rule2: (
    <>
      Type in English, in transliteration or in Arabic script: <em>Uthman</em>, <em>&lsquo;Uthmān</em> and <span lang="ar">عثمان</span> all
      count, and small typos are forgiven.
    </>
  ) as ReactNode,
  rule3: (max: number) =>
    `A right answer gets a grade from how rare it is, and the grade decides its points and how far you sink: 10 metres a point, up to ${max} points in a dive.`,
  rule4: (tries: number) =>
    `A wrong answer tells you why, and you may try again while your breath lasts. An answer we don’t have on our list is checked when the site has an answer checker, and your breath is paused while it is being checked, and for a few seconds while you read why an answer wasn’t accepted (until you start typing again). If it can’t be checked, it is kept for a person to review and is not counted as wrong. Each question takes ${tries} tries that aren’t accepted, whether wrong or checked; the last one ends the question. If your breath runs out with an answer typed but not sent, it is checked as if you had sent it. Pressing back during a question asks before you leave.`,
  rule5: "Your total decides how deep you go and the pearl you surface with. Your scholarly rank is the average grade of your answers that scored.",
  helpNote: (q: number, count: number) =>
    `Today’s dive is the same ${q} questions for everyone and can be played once; a new one opens at midnight. Practice dives are unlimited and draw from all ${count} questions.`,

  // ── About the answers ──
  about1: (count: number) =>
    `All ${count} questions are drafts. Every accepted answer carries a source (a verse, a hadith number, a book or a date), and none should be treated as settled until qualified scholars have reviewed them.`,
  about2: (checker: "none" | "search" | "noSearch") =>
    `No list can hold every right answer. When you give one we don’t have, ${
      checker === "noSearch"
        ? "an automatic answer checker (an AI) judges it from what it knows. It accepts an answer only when it is sure, and its verdict stands; only an answer it cannot decide goes to a person to review."
        : checker === "search"
          ? "an automatic answer checker (an AI that searches the web) looks for reliable sources and decides. Its verdicts are labelled as such and stand; only an answer it cannot decide goes to a person to review."
          : "it is kept for a person to review. On sites with an answer checker, an AI searches for sources and decides provisionally first."
    } A missing answer is never marked wrong for that alone.`,
  about3:
    "How rare each answer is was judged once, when it was added, and it never changes: the same answer is always worth the same points, whoever gives it and however often it is given. An answer accepted later, by the answer checker or a reviewer, is given its rarity once, when it is accepted.",
  about4:
    "The titles Layman, Student of Knowledge, Scholar, Mufti, Grand Mufti and Shaykh al-Islam are game labels for how rare an answer is and how far you have come. They are not religious qualifications or scholarly credentials.",
  about5:
    "The pearls are real grades from the Gulf pearl trade, except Durrat al-ʿIlm, a legendary pearl invented for the game. The rare-answer format is inspired by daily diving word games; the artwork, questions and code here are original.",
  about6:
    "Questions, answers and their notes are written in English and Arabic as they come from the question list. In Urdu, the questions and answers are shown in a translation that Urdu-speaking scholars have yet to check; the right answers, grades and points are the same in every language.",

  // ── Replays, the crowd, streaks, past dives ──
  replayNumber: (n: number) => `Dive #${n} replay`,
  everyoneOnDive: (n: number) => `Everyone on Dive #${n}`,
  crowdAria: (points: number, dive: number) => `Your score of ${points} against everyone's scores on Dive #${dive}`,
  crowdPlace: (place: number, of: number, isToday: boolean, dive: number) => `You’re #${num(place)} of ${num(of)} ${isToday ? "divers today" : `divers on Dive #${dive}`}.`,
  crowdNotDeeper: (isToday: boolean, dive: number) => `Not deeper than other ${isToday ? "divers today" : `divers on Dive #${dive}`} yet.`,
  crowdDeeper: (percent: number, isToday: boolean, dive: number) => `Deeper than ${percent}% of ${isToday ? "divers today" : `divers on Dive #${dive}`}.`,
  crowdFromReal: (plays: number) => `From ${num(plays)} finished dives.`,
  crowdEstimated: (min: number, plays: number) => `Estimated from this dive's questions until ${min} divers have finished${plays > 0 ? ` (${plays} so far)` : ""}.`,
  streakSaved: (dive: number, n: number) => `(streak saver used for Dive #${dive}: one missed day in ${n} is forgiven)`,
  pastDives: "Past dives",
  pastDivesText: "Every daily dive so far. A replay is a practice dive: it doesn’t change your streak.",
  replayBest: (n: number) => `Replay best ${n}`,
  notPlayed: "Not played",
  showAll: (n: number) => `Show all ${n}`,
  diveCouldNotLoad: (n: number) => `Dive #${n} couldn’t be loaded. Check your connection and try again.`,
  finishCurrentFirst: "Finish the dive you’re on first.",
  subject: "Subject",
  everySubject: "Every subject (seven different ones)",
  dailyUnderway: "Today's dive is under way",
  practiceUnderway: "Your practice dive is under way",
  breathStillRunning: (s: number) => `Your breath is still running: ${s} ${s === 1 ? "second" : "seconds"} left.`,
  breathIsPaused: "Your breath is paused.",
  backToTheDive: "Back to the dive",
  leaveIt: "Leave it",
  leaveAskTitle: "Leave the dive?",
  leaveAskDaily: "Your breath is paused and the question hidden while you decide. Leaving skips this question; you can carry on with the next one later today.",
  leaveAskPractice: "Your breath is paused and the question hidden while you decide. Leaving ends this practice dive.",
  stayAndDive: "Stay and dive",
  skipAndLeave: "Skip it and leave",
  leaveTheDive: "Leave the dive",

  // ── Challenges ──
  challengeTitle: "A friend challenged you",
  challengeText: (n: number, points: number | null) =>
    `Dive the same ${n} ${n === 1 ? "question" : "questions"} as a practice dive${points !== null ? `, and try to beat their ${points} points` : ""}.`,
  takeChallenge: "Take the challenge",
  notNow: "Not now",
  linkCopied: "Link copied",
  copyChallengeLink: "Copy challenge link",
  challengeLinkAria: "Challenge link, ready to copy",
  challengeScored: (points: number) => `A friend’s challenge: you scored ${points} points.`,
  challengerScored: (points: number) => `Your challenger scored ${points} points.`,
  youWentDeeper: "You went deeper.",
  theyWentDeeper: "They went deeper this time.",
  aTie: "A tie, to the metre.",

  // ── Friends' groups ──
  diveWithFriends: "Dive with friends",
  friendsIntro: "Race friends or family on the daily dive: make a private group and send its link, or join one with a code.",
  makeAGroup: "Make a group",
  joinWithCode: "Join with a code",
  groupName: "Group name",
  groupNamePlaceholder: "Family, class, masjid…",
  inviteCodeOrLink: "Invite code or link",
  yourNickname: "Your nickname in the group",
  makeTheGroup: "Make the group",
  join: "Join",
  cancel: "Cancel",
  friendsNote: "Only daily dives count. Your nickname and daily totals are seen by everyone with the group’s code; leaving deletes them.",
  yourGroupsOn: (n: number) => `Your groups on Dive #${n}`,
  weeksBest: (names: ReactNode, week: number): ReactNode => (
    <>
      Best diver this week: {names}, {week} points since Monday
    </>
  ),
  boardYou: "(you)",
  notYet: "not yet",
  weekSinceMonday: "Daily dives since Monday",
  weekPoints: (n: number) => `week ${n}`,
  groupCode: (code: string) => `code ${code}`,
  loadingBoard: "Loading today’s board…",
  copyInviteLink: "Copy invite link",
  leaveGroupConfirm: (name: string) => `Leave ${name}? Your nickname and scores in it are deleted.`,
  leave: "Leave",
  /** Server error codes in the player's language. Empty in English: the server's own message is shown. */
  groupErrors: {} as Record<string, string>,

  // ── Privacy ──
  privacy: "Privacy",
  privacyIntro:
    "There are no accounts, no advertising and no tracking. Your dives, the questions you have been asked, your streak, rank and settings are saved in this browser only. Settings has a backup you can download, and a button that deletes your dives, the list of questions asked, your streak and rank. Your settings, your friends’ groups, and your Halaqa name and key stay until you clear this site’s data in your browser.",
  privacyKept:
    "When you give an answer that is not on a question’s list, this site keeps the text you typed and which question it was for, so it can be checked and added for everyone. It is not linked to you: no name, account or address is kept with it.",
  privacyChecker: (service: string | null, searches: boolean, gemini: boolean) =>
    `To check such an answer, the site sends the question and your answer, and nothing about you, to an AI service (${service || "an AI provider"})${searches ? ", which searches the web for sources" : ""}.${gemini ? " Google may keep what it is sent and use it to improve its products, so do not type anything personal as an answer." : ""}`,
  privacyAbuse:
    "To stop abuse, the site counts how much comes from each network address: answers, error reports, new halaqas and groups joined in an hour, and visits, scores and new groups in a day. It uses a scrambled form of the address that changes every day, and never stores the address in the clear. Each count is deleted within about an hour of its hour or day ending.",
  privacyStrings:
    "In a Halaqa game, the site keeps the name you give, your answers and the scores while the game lasts; everyone in it sees your answers once each question is over. Your device keeps a random key so you can rejoin. A halaqa is forgotten an hour after everyone has left. Answers not on our list are checked and kept like any other.",
  privacyGroups:
    "If you make or join a group to dive with friends, the site keeps the group’s name, the nickname you choose and your daily dive totals (dive number and points, for the last 60 dives). Everyone with the group’s code can see them. Your device keeps a private key that proves you are in the group; the site stores only a scrambled form of it. Leaving a group deletes your nickname and totals from it, and a group with nobody left is deleted.",
  privacyTally:
    "When you finish a daily dive, its number and your total (for example “Dive #3, 145 points”) are added to an anonymous tally, so the game can tell you how deep you went compared with everyone. An easy-mode dive is marked as such and counted apart. Nothing else is sent with it.",
  privacyVisits:
    "To see how many people use the game and whether they come back, your browser tells the site once a day that it was opened, and once that you played: on how many different days, and how many days ago you first and last played (for example “a dive, 3rd day, first played 5 days ago”). It also tells the site when you begin and when you finish a daily dive. This browser keeps those dates itself, and the site only adds the numbers up, to improve the game. You are given no player number, and nothing that identifies you or your device is sent with them, though a scrambled network address limits abuse as above. Browsers with Global Privacy Control turned on are not counted, and you can switch this off here:",
  countMe: "Count my visits",
  countMeHint: "Off: this browser sends none of these counts and deletes the ones it kept. The game works the same.",
  privacyErrors:
    "If the game hits an error, it may send the error message and the page it happened on (never what you typed) to the site’s logs, which are kept for a few days. The site is hosted by Cloudflare, which handles requests as any web host does.",
  privacyContact: (link: ReactNode): ReactNode => (
    <>
      Questions, or want an answer you typed removed? Write to {link} and say which question and what you typed.
    </>
  ),
  privacyOffline:
    "This copy of the game has no server: nothing you type leaves this browser. Answers that are not on a list are kept here, awaiting review.",
  privacyChallenge: "A challenge link holds only the questions and your score. Whoever you send it to sees those, and nothing else.",
  privacyEnglishPrevails: "",

  // ── Titles, grades, stages and pearls ──
  titles: {
    layman: "Layman",
    talib: "Student of Knowledge",
    alim: "Scholar",
    mufti: "Mufti",
    muftiAmm: "Grand Mufti",
    shaykhAlIslam: "Shaykh al-Islam",
  } as Record<TitleId, string>,
  gradeDescriptions: {
    layman: "An answer almost anyone could give",
    talib: "A well-known answer",
    alim: "A good answer that takes some knowledge",
    mufti: "An uncommon answer",
    muftiAmm: "A rare answer",
    shaykhAlIslam: "An exceptionally rare answer",
  } as Record<TitleId, string>,
  stageLines: {
    shallows: "Sunlit water over sand and seagrass. Every diver starts here.",
    banks: "Gulf pearlers called the oyster beds hayrāt. The good pearls begin here.",
    reefs: "Coral ledges and turtles: answers fewer people think of.",
    deep: "Blue water with no floor in sight. Only uncommon answers carry you on.",
    darkness: "“Darknesses, one above another” (Qur'an 24:40). Only rare answers reach this far.",
    shoreless: "A sea with no shore in sight. Very few divers ever come this deep.",
  } as Record<StageId, string>,
  pearlRarity: {
    empty: "No pearl",
    majhulah: "Common",
    badlah: "Uncommon",
    qulwah: "Rare",
    jiwan: "Very rare",
    danah: "Exceptional",
    durrah: "Legendary",
  } as Record<string, string>,
  pearlDescriptions: {
    empty: "Many oysters hold no pearl at all, and some days a whole crew brought none up.",
    majhulah: "“The unknown one”: a large, irregular pearl. Merchants said one sometimes hid a perfect pearl beneath its surface.",
    badlah: "A good pearl that is not quite round. Gulf traders ranked it fifth in quality.",
    qulwah: "Not perfectly round, but counted among the good grades of Gulf pearl.",
    jiwan: "Rose-tinted white, perfectly round and pure in lustre: the pearl merchants held up as the ideal.",
    danah: "Large, round and even: the top of the traditional grading. A perfect one keeps rolling on a flat surface.",
    durrah: "The Pearl of Knowledge: a legendary pearl made up for this game. No pearl of this name exists in the real pearl trade.",
  } as Record<string, string>,

  // ── Achievements ──
  achievements: {
    "full-catch": (n: number) => ["A full catch", `All ${n} answers were correct.`],
    "no-easy-answers": () => ["No easy answers", "Every correct answer was of Scholar grade or rarer."],
    "three-rare": (n: number) => ["Deep knowledge", `${n} answers of Mufti grade or rarer.`],
    "two-shaykh": (n: number) => ["Back to the depths", `${n} Shaykh al-Islam answers in one dive.`],
    "one-shaykh": () => ["A Shaykh al-Islam answer", "One answer almost nobody gives."],
    archive: (n: number) => ["Beyond the list", `${n} correct ${n === 1 ? "answer was" : "answers were"} not on the curated list.`],
    deepest: (n: number) => ["Your deepest dive yet", `Deeper than all ${n} of your earlier dives on this device.`],
    legendary: () => ["The legendary pearl", "You reached the Shoreless Sea and brought up Durrat al-ʿIlm."],
  } as Record<string, (n: number) => [string, string]>,
};

export type Messages = typeof en;

export const ar: Messages = {
  lang: "ar",
  dir: "rtl",
  fullStop: ".",
  locale: "ar-u-nu-latn",

  num,
  metres: (m: number) => `${num(Math.round(m))} م`,
  pts: (n: number) => `${num(n)} نقطة`,
  secs: (s: number) => `${s} ث`,

  chooseTitle: "اختر لغتك",
  chooseHint: "تحدّد اللغة الأزرار والقوائم والتعليمات. تظهر الأسئلة بالعربية والإنجليزية، ويمكنك الإجابة بأيٍّ منهما. واختر الأردية لتكون الأسئلة بالأردية أيضًا.",
  languageLabel: "اللغة",
  languageHint: "لغة الأزرار والقوائم والتعليمات. تبقى الأسئلة بالعربية والإنجليزية معًا، إلا في الأردية فتكون الأسئلة بالأردية أيضًا.",

  menu: "القائمة",
  soundEffects: "المؤثرات الصوتية",
  settings: "الإعدادات",
  close: "إغلاق",
  home: "الرئيسية",
  backToYourDive: "العودة إلى غوصتك",
  todaysResults: "نتائج اليوم",
  startDive: (n: number) => `ابدأ الغوصة رقم ${n}`,
  todaysDive: "غوصة اليوم",
  practiceDive: "غوصة تدريبية",
  leavePractice: "اترك هذه الغوصة التدريبية",
  howToPlay: "طريقة اللعب",
  ranksAndGrades: "الرتب والدرجات",
  aboutTheAnswers: "عن الإجابات",
  dailyStillOpen: "غوصة اليوم ما زالت مفتوحة. أكملها لتبدأ غوصة تدريبية.",
  gameNav: "اللعبة",

  on: "نعم",
  off: "لا",
  soundHint: "أصوات قصيرة بأسلوب الألعاب القديمة للعدّ التنازلي ولإجاباتك.",
  screenLines: "خطوط الشاشة",
  screenLinesHint: "خطوط خفيفة عبر الشاشة، كشاشات العرض القديمة.",
  arabicPrompts: "نص السؤال بالعربية",
  arabicPromptsHint: "إظهار كل سؤال بالعربية تحت نصه الإنجليزي.",
  easyMode: "الوضع السهل",
  easyModeHint: (read: number, answer: number) =>
    `للمبتدئين: لا تسأل الغوصة اليومية والتدريب إلا أسئلة لها إجابات مشهورة كثيرة، مع ${read} ثوانٍ للقراءة و${answer} ثانية من النَّفَس. وللغوصات السهلة غوصتها اليومية وسلسلتها ومقارنتها الخاصة، وتُحتسب بنصف النقاط في رتبتك. ويسري ذلك من غوصتك التالية.`,
  easyDiveNumber: (n: number | null) => `الغوصة السهلة رقم ${n}`,
  easyTag: "سهلة",
  modeTitle: "كيف تحب أن تبدأ؟",
  modeEasyHint: (read: number, answer: number) => `جديد على اللعبة؟ أسئلة لها إجابات مشهورة كثيرة، مع ${read} ثوانٍ للقراءة و${answer} ثانية للإجابة.`,
  normalMode: "الوضع العادي",
  modeNormalHint: (read: number, answer: number) => `كل الأسئلة، ومنها الصعبة، مع ${read} ثوانٍ للقراءة و${answer} ثانية للإجابة.`,
  modeNote: "تُحتسب الغوصات السهلة بنصف النقاط في رتبتك، ولا تظهر في لوحات الأصدقاء. ويمكنك تغيير ذلك في أي وقت من الإعدادات.",
  room: {
    title: "الحلقة: غوصوا معًا مباشرة",
    intro:
      "اجمع أصدقاءك في حلقة، من اثنين إلى عشرة. يأتي السؤال نفسه للجميع في الوقت نفسه، ويجيب كلٌّ على انفراد، وله ثلاث محاولات. الإجابات الصحيحة الأندر نقاطها أكثر، وأسرع ثلاث إجابات صحيحة تنال مكافأة سرعة (+15، +10، +5). وبعد آخر سؤال يفوز صاحب أعلى مجموع. كل حلقة خاصة: أرسل رمزها إلى أصدقائك.",
    menu: "الحلقة مع الأصدقاء",
    yourName: "اسمك في اللعبة",
    namePlaceholder: "أمينة، بلال…",
    make: "ابدأ حلقة",
    codeLabel: "رمز الحلقة",
    codePlaceholder: "رمز من 4 أحرف",
    join: "انضم",
    roomCode: (code: string) => `الحلقة ${code}`,
    copyLink: "انسخ رابط الحلقة",
    linkCopied: "نُسخ الرابط",
    settingsTitle: "إعدادات اللعبة",
    questionsSetting: "عدد الأسئلة",
    secondsSetting: "وقت كل سؤال",
    seconds: (n: number) => `${n} ث`,
    kindSetting: "أي الأسئلة",
    allQuestions: "الكل",
    easyQuestions: "السهلة",
    settingsSummary: (questions: number, seconds: number, easy: boolean) =>
      `${questions} أسئلة، ${seconds} ثانية لكل سؤال، ${easy ? "الأسئلة السهلة فقط" : "كل الأسئلة"}.`,
    onlyHostSettings: "المضيف يختار الإعدادات.",
    lobbyText: (n: number, min: number) => (n < min ? `بانتظار الغوّاصين: يلزم ${min} على الأقل.` : `${n} غوّاصين جاهزون. يبدأ المضيف حين يدخل الجميع.`),
    start: "ابدأ اللعبة",
    hostStarts: "المضيف يبدأ اللعبة.",
    questionOf: (n: number, total: number) => `السؤال ${n} من ${total}`,
    answerPlaceholder: "إجابتك",
    send: "أجب",
    triesLeft: (n: number) => (n === 1 ? "بقيت محاولة واحدة" : n === 2 ? "بقيت محاولتان" : `بقيت ${n} محاولات`),
    wrongTry: (text: string) => `${text} ليست صحيحة.`,
    unsure: (text: string) => `تعذّر علينا تأكيد ${text}، فلا نقاط لها هنا، وتُحتسب محاولة.`,
    tooSlow: (text: string) => `تعذّر فحص ${text} في الوقت، فتُحتسب محاولة.`,
    checking: "جارٍ فحص إجابتك…",
    youAnswered: (text: string, detail: string) => `إجابتك: ${text} (${detail}). بانتظار الآخرين…`,
    outOfTries: "لم تبقَ لك محاولات في هذا السؤال. بانتظار الآخرين…",
    timeUp: "انتهى الوقت!",
    statusDone: "أجاب",
    statusTyping: "يكتب…",
    statusThinking: "يفكّر",
    revealTitle: (n: number) => `إجابات السؤال ${n}`,
    noAnswer: "لا إجابة",
    gradePoints: (grade: string, points: number) => `${grade}، +${points}`,
    speedBonus: (n: number) => `مكافأة سرعة +${n}`,
    nextIn: (seconds: number, last: boolean) => (last ? `النتائج النهائية بعد ${seconds}…` : `السؤال التالي بعد ${seconds}…`),
    nextNow: (last: boolean) => (last ? "اعرض النتائج النهائية" : "السؤال التالي"),
    points: (n: number) => `${n} نقطة`,
    you: "(أنت)",
    host: "المضيف",
    away: "غائب",
    winner: (name: string) => `فاز ${name}!`,
    youWin: "فزت!",
    tie: (names: string) => `تعادل: ${names}!`,
    finalScores: "النتائج النهائية",
    rematch: "العبوا مرة أخرى",
    leave: "غادر الحلقة",
    reconnecting: "جارٍ إعادة الاتصال…",
    errors: {
      full: "هذه الحلقة ممتلئة (10 غوّاصين).",
      started: "بدأت هذه اللعبة. انتظر التالية أو ابدأ حلقة.",
      no_name: "اختر اسمًا أولًا.",
      not_host: "لا يفعل ذلك إلا المضيف.",
      too_few: "يلزم غوّاصان على الأقل.",
      no_questions: "تعذّر توزيع الأسئلة. حاول مرة أخرى.",
      no_room: "لا توجد حلقة بهذا الرمز (تُنسى بعد ساعة من مغادرة الجميع).",
      offline: "تعذّر الوصول إلى الخادم. تحقّق من اتصالك وحاول مرة أخرى.",
      too_many_rooms: "بُدئت حلقات كثيرة من هنا خلال هذه الساعة.",
      other: "لم ينجح ذلك. حاول مرة أخرى.",
    } as Record<string, string>,
  },
  shareEasy: " (الوضع السهل)",
  yourDivesHere: "غوصاتك على هذا الجهاز",
  nothingSaved: "لم يُحفظ شيء بعد. تبقى غوصاتك في هذا المتصفح، ولا يوجد حساب.",
  divesSaved: (n: number) => `${arCount(n, "غوصة واحدة محفوظة", "غوصتان محفوظتان", "غوصات محفوظة", "غوصة محفوظة")} في هذا المتصفح. لا يوجد حساب.`,
  deleteConfirm: (n: number) => `هل تريد حذف غوصاتك كلها (${num(n)})، ونتيجة اليوم، وسلسلة أيامك، وتقدّم رتبتك؟`,
  deleteMyDives: "احذف غوصاتي",
  keepThem: "أبقِها",
  backupTitle: "احفظ نسخة من تقدّمك",
  backupHint: "غوصاتك ورتبتك محفوظة في هذا المتصفح فقط. نزّل نسخة احتياطية لنقلها إلى جهاز أو متصفح آخر.",
  downloadBackup: "تنزيل نسخة احتياطية",
  restoreFromFile: "الاستعادة من ملف",
  backupSaved: "حُفظت النسخة الاحتياطية. احتفظ بالملف في مكان آمن.",
  backupNotSaved: "لم تُحفظ النسخة الاحتياطية.",
  backupCantSave: "لا تستطيع هذه الصفحة حفظ الملفات. افتح اللعبة في متصفح لتنزيل نسخة احتياطية.",
  backupDownloaded: "نُزّلت النسخة الاحتياطية. احتفظ بالملف في مكان آمن.",
  restored: (n: number) => `استُعيدت ${arCount(n, "غوصة واحدة", "غوصتان", "غوصات", "غوصة")} من النسخة الاحتياطية.`,
  backupUnreadable: "تعذّرت قراءة هذا الملف بوصفه نسخة احتياطية.",
  backupErrors: {
    not_backup: "هذا الملف ليس نسخة احتياطية من غوّاص العلم.",
    bad_dives: "تعذّرت قراءة الغوصات في هذه النسخة الاحتياطية.",
    bad_rank: "تعذّرت قراءة تقدّم الرتبة في هذه النسخة الاحتياطية.",
  },

  tagline: "سبعة أسئلة لكلٍّ منها إجابات صحيحة كثيرة. كلما ندرت إجابتك غصتَ أعمق، وخرجتَ بلؤلؤة أنفس.",
  continueToday: "تابع غوصة اليوم ▼",
  todaysReport: "تقرير غوصة اليوم",
  beginDescent: "▼ ابدأ الغوص ▼",
  today: "اليوم",
  todayDate: (date: string) => `اليوم، ${date}`,
  findingToday: "جارٍ البحث عن غوصة اليوم…",
  diveNumber: (n: number | null) => `الغوصة رقم ${n}`,
  dailyOnQuestion: (round: number, total: number) => `أنت في السؤال ${round} من ${total}. ظلّ نَفَسك ينفد أثناء غيابك.`,
  dailyDone: (depth: string, points: number): ReactNode => (
    <>
      انتهت: بلغتَ <strong className="depth-text">{depth}</strong> بـ {arCount(points, "نقطة واحدة", "نقطتين", "نقاط", "نقطة")}.
    </>
  ),
  answersByGradeAria: "إجاباتك حسب الدرجة",
  noPoints: "بلا نقاط",
  dailyIntro: (q: number, read: number, answer: number) =>
    `${q} أسئلة، هي نفسها للجميع اليوم. ${read} ثوانٍ للقراءة، و${answer} ثانية من النَّفَس للإجابة. غوصة واحدة في اليوم.`,
  finishPracticeFirst: "أكمل غوصتك التدريبية أولًا.",
  streak: (n: number) => `أيام متتالية: ${num(n)}`,
  practiceTitle: "غوصات تدريبية",
  practiceText: (count: number) => `بلا حدّ، من بين ${num(count)} سؤالًا أو من موضوع واحد. تُحتسب بنصف قيمتها في رتبتك العامة.`,
  continuePractice: "تابع الغوصة التدريبية",
  finishTodayFirst: "أكمل غوصة اليوم أولًا.",
  gradesTitle: "إلى أيّ عمق تأخذك الإجابة",
  gradesNote:
    "تُستمدّ درجة الإجابة من مدى ندرتها، ويُحكم بها مرة واحدة لكل إجابة: الإجابة نفسها تنال الدرجة نفسها دائمًا. الإجابة الخاطئة، أو عدم الإجابة، لا تكسب شيئًا. الألقاب تسميات لعبٍ للندرة، لا مؤهلات.",
  stagesTitle: "البحر ولآلئه",
  legendary: "أسطورية",
  stagesNote:
    "نتيجتك تحدد عمق غوصك (10 أمتار لكل نقطة)، وأعمق طبقة تبلغها تحدد اللؤلؤة التي تصعد بها. خمسٌ منها درجات حقيقية للؤلؤ الخليج، أما «درّة العلم» فأسطورة صُنعت لهذه اللعبة.",
  eachQuestion: "كل سؤال",
  step1: (s: number) => `اقرأه: ${s} ثوانٍ.`,
  step2: (s: number) => `اكتب إجابة واحدة، بالعربية أو الإنجليزية أو بحروف لاتينية، قبل أن ينفد نَفَسك: ${s} ثانية.`,
  step3: "اهبط بحسب درجتها، ثم واصل الغوص إلى السؤال التالي.",
  fullRules: "القواعد كاملة",
  draftNote:
    "الأسئلة مسوّدات، لكل إجابة فيها مصدر، وهي بانتظار مراجعة أهل العلم. الإجابة غير الموجودة في قائمتنا لا تُعدّ خاطئة لهذا السبب وحده: إما أن تُفحص، وإما أن تُحفظ ليراجعها شخص.",

  noDiveUnderWay: "لا توجد غوصة جارية",
  backToBoat: "العودة إلى السفينة",
  diveIsOver: "انتهت هذه الغوصة",
  seeYourReport: "اعرض تقرير غوصتك",
  aboard: "على متن السفينة",
  overTheSide: "إلى الماء!",
  srResult: (title: string, points: number) => `إجابة بدرجة ${title}، ${arCount(points, "نقطة واحدة", "نقطتان", "نقاط", "نقطة")}.`,
  youReach: "وصلتَ إلى",
  depth: "العمق",
  points: "النقاط",
  questionOf: (n: number, total: number) => `السؤال ${n} من ${total}`,
  toNextStage: (metres: string, stage: string) => `${metres} حتى ${stage}`,
  deepestStage: "أعمق الطبقات كلها",
  progressNextStage: "التقدم نحو الطبقة التالية",
  opensInAria: (s: number) => `يُفتح مربع الإجابة بعد ${s}`,
  readQuestion: (s: number) => `اقرأ السؤال. يُفتح مربع الإجابة بعد ${s} ثوانٍ.`,
  secondsLeft: (s: number) => `بقيت ${s} ثوانٍ`,
  paused: "متوقف",
  breath: "النَّفَس",
  breathLeftAria: (s: number) => `بقي من النَّفَس ${s} ثانية`,
  keepThisAnswer: "احتفظ بهذه الإجابة",
  skip: "تخطَّ",
  yourAnswer: "إجابتك",
  getReady: "استعدّ…",
  tryDifferentPlaceholder: "جرّب إجابة أخرى",
  typeYourAnswer: "اكتب إجابتك",
  answer: "أجب",
  reason: reasonInArabic,
  // The question files' near-miss notes have an Arabic version. One without it (a new near miss that has
  // none yet) shows an Arabic line, then the English note.
  nearMissNote: (note: string, noteAr?: string | null): ReactNode =>
    noteAr ? (
      <span dir="auto">{noteAr}</span>
    ) : (
      <>
        {reasonInArabic(note, null, "nearMiss")}{" "}
        <span dir="ltr" lang="en">
          {note}
        </span>
      </>
    ),
  ambiguousNotice: (typed: ReactNode, books: ReactNode): ReactNode => (
    <>
      {typed} قد يعني أكثر من كتاب: <span dir="auto">{books}</span>. <strong>حدّد المؤلف في إجابتك.</strong>
    </>
  ),
  wrongNotice: (typed: ReactNode, reason: ReactNode): ReactNode => (
    <>
      {typed} غير مقبولة.{reason ? <> <span dir="auto">{reason}</span></> : null} <strong>جرّب إجابة أخرى ما دام في نَفَسك بقية.</strong>
    </>
  ),
  notOnListNotice: (typed: ReactNode, reason: string | null, online: boolean): ReactNode => (
    <>
      {typed} ليست في قائمتنا بعد.{" "}
      {online ? "حُفظت ليراجعها مراجِع، فلن تُعدّ خاطئة." : "لا تستطيع هذه النسخة من اللعبة فحصها، فلن تُعدّ خاطئة."}{" "}
      {reason && !GENERIC_PENDING_REASONS.has(reason) && (
        <>
          <span dir="auto">
            {reason}
          </span>{" "}
        </>
      )}
      جرّب إجابة أخرى، أو احتفظ بهذه.
    </>
  ),
  checking: (typed: ReactNode): ReactNode => (
    <>
      جارٍ فحص {typed} بأداة فحص الإجابات. نَفَسك متوقف.
    </>
  ),
  suggestNotice: (typed: ReactNode, suggestion: ReactNode): ReactNode => (
    <>
      {typed} ليست في قائمتنا. هل تقصد {suggestion}؟
    </>
  ),
  suggestYes: "نعم، هذه",
  suggestNo: "لا، أقصد ما كتبتُ",
  answerCount: (n: number, max: number) => `${n} / ${max} حرفًا`,
  hearArabicAria: (text: string) => `استمع إلى «${text}» بالعربية`,
  hearArabicTitle: "استمع إليها بالعربية",
  pipScored: (title: string, points: number) => `${title}، ${arCount(points, "نقطة واحدة", "نقطتان", "نقاط", "نقطة")}`,
  pipPending: "محفوظة للمراجعة",
  noPointsLower: "بلا نقاط",
  pipNow: "الآن",
  pipToCome: "لم يأتِ بعد",
  pipLabel: (i: number, label: string) => `السؤال ${i}: ${label}`,
  awaitingReview: "بانتظار المراجعة",
  skipped: "تُخطّي",
  outOfBreath: "نفد النَّفَس",
  notAccepted: "غير مقبولة",
  gradeLine: (description: string, points: number, metres: string) =>
    `${description}: ${arCount(points, "نقطة واحدة", "نقطتان", "نقاط", "نقطة")}، وهبوط ${metres}.`,
  youTyped: (typed: ReactNode, method: string | null | undefined): ReactNode => (
    <>
      كتبتَ {typed}
      {method === "close"
        ? "، وهي كتابة قريبة."
        : method === "suggested"
          ? "، وقلتَ إنك تقصد هذه."
          : method === "keyword"
          ? "، وهي تصفها."
          : method === "fuller"
            ? "، وهي صيغة أتمّ للاسم."
            : "."}
    </>
  ),
  pendingOnline: "ليست في قائمتنا ولم يتسنَّ فحصها بعد، فحُفظت لمراجِع. لا تُعدّ خاطئة.",
  pendingOffline: "ليست في قائمتنا، ولا تستطيع هذه النسخة من اللعبة فحصها. لا تُعدّ خاطئة.",
  verdictVerified: "ليست في القائمة المعتمدة، لكن أكّدها مراجِع.",
  verdictReviewerRejected: "استبعد مراجِعٌ هذه الإجابة.",
  verdictAiAccepted: "فُحصت آليًّا بأداة فحص الإجابات (ذكاء اصطناعي).",
  verdictAiRejected: "استبعدتها أداة الفحص الآلي (ذكاء اصطناعي).",
  moreAboutAnswer: "المزيد عن هذه الإجابة",
  answersThatWouldHaveCounted: "إجابات كانت ستُحتسب",
  source: (s: string): ReactNode => (
    <>
      المصدر: <bdi dir="ltr">{s}</bdi>
    </>
  ),
  flaggedAnswer: "هذه الإجابة معلَّمة ليفحصها مراجِع قبل الاعتماد عليها.",
  rarerDeeper: "إجابات أندر كانت ستأخذك أعمق:",
  wouldHaveCountedColon: "إجابات كانت ستُحتسب:",
  surfaceWithPearl: "اصعد بلؤلؤتك",
  diveOn: "واصل الغوص",
  fromDiversLog: "من سجلّ الغوّاص",
  pressure: (n: number) => `الضغط ${num(n)} أضعاف ضغط السطح`,

  noReportYet: "لا توجد غوصة لعرض تقريرها بعد",
  finishToReport: "أكمل غوصة وسيظهر تقريرها هنا.",
  divingReport: "تقرير الغوص",
  reportTotal: (points: number, depth: number): ReactNode => (
    <>
      <span className="res-points">{points}</span> نقطة، على عمق <span className="res-depth">{num(depth)} م</span>
    </>
  ),
  yourAnswersByGrade: "إجاباتك حسب الدرجة",
  uniqueNote: "الإجابات الصحيحة الفريدة هي إجابات صحيحة لم تُعطها في غوصاتك السابقة على هذا الجهاز.",
  milestones: "محطات الغوصة",
  diveAgain: "غوصة تدريبية أخرى",
  yourCareerRank: "رتبتك العامة",
  howFarEach: "إلى أيّ عمق أخذتك كل إجابة",
  yourAnswers: "إجاباتك",
  surfacedWith: "صعدتَ بـ",
  broughtUp: "صعدتَ بـ",
  noPearl: "بلا لؤلؤة",
  realPearlGrade: "درجة حقيقية من لؤلؤ الخليج",
  legendaryTag: "أسطورية: من الخيال، لا توجد إلا في هذه اللعبة",
  foundAt: (depth: string, stage: ReactNode): ReactNode => (
    <>
      وُجدت على عمق {depth}، في {stage}.
    </>
  ),
  scoreDecided: (points: number) => `نتيجتك (${num(points)}) هي التي حدّدت اللؤلؤة.`,
  morePointsFor: (needed: number, pearl: string) =>
    `${arCount(needed, "نقطة واحدة إضافية", "نقطتان إضافيتان", "نقاط إضافية", "نقطة إضافية")} كانت ستصعد بك بـ${pearl}.`,
  noPearlRarer: "لا لؤلؤة أندر منها.",
  pearlsByPoints: "اللآلئ حسب مجموع النقاط",
  scholarlyTitle: "رتبتك العلمية",
  scholarlyAverage: (counted: number, average: string, title: string) =>
    `${counted === 1 ? "درجة إجابتك التي كسبت نقاطًا" : `متوسط درجات إجاباتك التي كسبت نقاطًا (${num(counted)})`} ${average} من 6، وأقرب لقب إليها: ${title}.`,
  scholarlyNone: "لم تكسب أيٌّ من إجاباتك نقاطًا في هذه الغوصة، فلا رتبة علمية لها.",
  scholarlyScaleAria: "الرتب العلمية حسب متوسط الدرجة",
  scholarlyFine:
    "تُحتسب كل إجابة كسبت نقاطًا بدرجتها، من 1 للعامّي إلى 6 لشيخ الإسلام، وتُستبعد الإجابات الخاطئة والتي بانتظار المراجعة. يُقرَّب المتوسط إلى أقرب لقب، والنصف يُجبَر إلى الأعلى. الألقاب تسميات لعب، لا مؤهلات.",
  gradeTableCaption: "الإجابات والنقاط حسب الدرجة",
  grade: "الدرجة",
  answers: "الإجابات",
  each: (n: number) => `${n} لكلٍّ منها`,
  total: "المجموع",
  factSubmitted: "الإجابات المرسلة",
  factCorrect: "الإجابات الصحيحة",
  factUnique: "الإجابات الصحيحة الفريدة",
  factPending: "بانتظار المراجعة",
  factDepth: "العمق الذي بلغتَه",
  factStage: "أعمق طبقة",
  stagesOfSea: "طبقات البحر",
  chartAria: (points: number, max: number) => `نتيجتك ${points} على مقياس من 0 إلى ${max}، مقارنةً بغوصاتك الأخرى على هذا الجهاز`,
  you: "أنت",
  chartFirst: "أول غوصة لك على هذا الجهاز. كل غوصة تُكملها تُضاف إلى هذا الرسم.",
  chartNotDeeper: (others: number) =>
    `لم تكن أعمق من أيٍّ من غوصاتك الأخرى على هذا الجهاز بعد (${arCount(others, "غوصة واحدة", "غوصتان", "غوصات", "غوصة")}).`,
  chartDeeper: (percent: number, others: number) =>
    `أعمق من ${percent}% من غوصاتك الأخرى على هذا الجهاز (${arCount(others, "غوصة واحدة", "غوصتان", "غوصات", "غوصة")}).`,
  diveLogAria: (summary: string) => `إلى أيّ عمق أخذتك كل إجابة. ${summary}.`,
  diveLogItem: (i: number, title: string | null, metres: string) => (title ? `${i}: ${title}، ${metres}` : `${i}: بلا نقاط`),
  logMetres: (m: number) => (m === 0 ? "0 م" : m === 1000 ? "1 كم" : `${m} م`),
  awaitingNotWrong: "بانتظار المراجعة: لا تُعدّ خاطئة",
  checkedAuto: " (فُحصت آليًّا)",
  noAnswer: "لا إجابة",
  details: "التفاصيل",
  youTypedPlain: (typed: ReactNode): ReactNode => (
    <>
      كتبتَ {typed}.
    </>
  ),
  rarerAnswers: "إجابات أندر: ",
  answersCountedInclude: "من الإجابات التي كانت تُحتسب: ",
  pointsAria: (n: number) => arCount(n, "نقطة واحدة", "نقطتان", "نقاط", "نقطة"),
  nextDiveOpens: (n: number) => `تُفتح الغوصة رقم ${n} بعد`,
  copied: "نُسخت",
  copyResult: "انسخ النتيجة",
  resultReadyAria: "نتيجتك، جاهزة للنسخ",

  shareTitleDaily: (n: number) => `غوّاص العلم Ghawwas al-Ilm، الغوصة رقم ${n}`,
  shareTitlePractice: "غوّاص العلم Ghawwas al-Ilm، غوصة تدريبية",
  shareDived: (metres: string, points: number, max: number) => `غصتُ ${metres}: ${points} من ${max} نقطة.`,
  shareEmpty: "صعدتُ بمحارة فارغة.",
  sharePearl: (name: string, real: boolean) => `صعدتُ بلؤلؤة ${name}${real ? "" : " (لؤلؤة أسطورية)"}.`,
  shareRank: (title: string, average: string) => `الرتبة العلمية: ${title} (متوسط الدرجة ${average} من 6).`,
  shareNoRank: "لا رتبة علمية: لم تكسب أيٌّ من إجاباتي نقاطًا.",

  progressNextRank: "التقدم نحو الرتبة التالية",
  ofPointsTo: (points: number, threshold: number, title: ReactNode): ReactNode => (
    <>
      {num(points)} من {num(threshold)} نقطة للوصول إلى {title}
    </>
  ),
  highestRank: (points: number) => `أعلى الرتب. ${num(points)} نقطة.`,
  howRanksWork: "كيف تعمل الرتب",
  newRank: "رتبة جديدة: ",
  rankAdded: (n: number) => `أضافت هذه الغوصة ${arCount(n, "نقطة رتبة واحدة", "نقطتَي رتبة", "نقاط رتبة", "نقطة رتبة")}.`,
  rankAddedNone: "لم تُضف هذه الغوصة أيّ نقاط رتبة.",
  practiceHalf: (cap: number) => `تُحتسب الغوصات التدريبية بنصف قيمتها، بحدٍّ أقصى ${cap} نقطة في اليوم.`,
  practiceUsedUp: (cap: number) => `استُنفد حدّ التدريب لليوم (${cap} نقطة)؛ وغوصة الغد تُحتسب كاملة.`,
  rankStart: "البداية",
  rankRules: (cap: number): ReactNode => (
    <>
      كل غوصة تُكملها تُضيف نقاط رتبة. غوصة اليوم تُضيف نتيجتها كاملة، والغوصة التدريبية تُضيف نصف نتيجتها، ولا يُضيف التدريب أكثر من {cap} نقطة في
      اليوم. كل خطوة أطول بكثير مما قبلها: بلوغ «شيخ الإسلام» يستغرق أشهرًا من الغوصات اليومية.
    </>
  ),
  rankThreeThings:
    "الألقاب الستة نفسها تسمّي ثلاثة أشياء مختلفة. درجة الإجابة تبيّن مدى ندرة تلك الإجابة. ورتبة الغوصة تأتي من مجموع نقاطها. أما رتبتك العامة هنا فتنمو مع كل غوصة تُكملها، والإجابة النادرة وحدها لا تغيّر رتبتك العامة.",
  rankDisclaimer:
    "هذه ألقاب لعب طريفة، وليست مؤهلات دينية. بلوغ أيٍّ منها لا يجعل أحدًا عالمًا ولا مفتيًا ولا مرجعًا في شيء.",

  rule1: (q: number) =>
    `تبدأ على متن السفينة. في كل غوصة ${q} أسئلة، ولكلٍّ منها إجابات صحيحة كثيرة: 3 ثوانٍ للقراءة، ثم 25 ثانية من النَّفَس لكتابة إجابة. يمكنك تخطّي السؤال.`,
  rule2: (
    <>
      اكتب بالعربية أو بالإنجليزية أو بحروف لاتينية: <span lang="ar">عثمان</span> و<em lang="en">Uthman</em> و<em lang="en">&lsquo;Uthmān</em> كلها تُحتسب،
      ويُتسامح في الأخطاء الإملائية الصغيرة.
    </>
  ),
  rule3: (max: number) =>
    `تنال الإجابة الصحيحة درجة بحسب ندرتها، والدرجة تحدّد نقاطها ومقدار هبوطك: 10 أمتار لكل نقطة، وحتى ${max} نقطة في الغوصة.`,
  rule4: (tries: number) =>
    `الإجابة الخاطئة تُبيَّن لك أسبابها، ويمكنك المحاولة من جديد ما دام في نَفَسك بقية. والإجابة التي ليست في قائمتنا تُفحص إن كان في الموقع أداة لفحص الإجابات، ويتوقف نَفَسك أثناء فحصها، وبضع ثوانٍ وأنت تقرأ سبب عدم قبول إجابة (إلى أن تبدأ الكتابة من جديد). وإن تعذّر فحصها حُفظت ليراجعها شخص ولا تُعدّ خاطئة. ولكل سؤال ${tries === 3 ? "ثلاث محاولات" : `${tries} محاولات`} غير مقبولة، خاطئةً كانت أو مفحوصة، وآخرها يُنهي السؤال. وإن نفد نَفَسك وفي الخانة إجابة كتبتَها ولم ترسلها، فُحصت كأنك أرسلتها. والرجوع أثناء السؤال يسألك قبل أن تغادر.`,
  rule5: "مجموع نقاطك يحدّد عمق غوصك واللؤلؤة التي تصعد بها. ورتبتك العلمية هي متوسط درجات إجاباتك التي كسبت نقاطًا.",
  helpNote: (q: number, count: number) =>
    `غوصة اليوم هي نفس الأسئلة الـ${q} للجميع، وتُلعب مرة واحدة، وتُفتح غوصة جديدة عند منتصف الليل بتوقيت المملكة المتحدة. الغوصات التدريبية بلا حدّ، وتأتي من بين ${num(count)} سؤالًا.`,

  about1: (count: number) =>
    `الأسئلة كلها (${num(count)} سؤالًا) مسوّدات. لكل إجابة مقبولة مصدر (آية أو رقم حديث أو كتاب أو تاريخ)، ولا ينبغي عدّ شيء منها نهائيًّا حتى يراجعها أهل العلم المؤهَّلون.`,
  about2: (checker: "none" | "search" | "noSearch") =>
    `لا تتسع قائمة لكل إجابة صحيحة. فإذا أعطيتَ إجابة ليست عندنا، ${
      checker === "noSearch"
        ? "تحكم عليها أداة فحص آلية (ذكاء اصطناعي) بحسب ما تعرفه. ولا تقبل إجابة إلا إذا كانت متأكدة منها، وحكمها نافذ؛ ولا يُحال إلى شخص ليراجعه إلا ما لم تستطع الحكم فيه."
        : checker === "search"
          ? "تبحث أداة فحص آلية (ذكاء اصطناعي يبحث في الإنترنت) عن مصادر موثوقة وتحكم. وتُوسم أحكامها بذلك وهي نافذة؛ ولا يُحال إلى شخص ليراجعه إلا ما لم تستطع الحكم فيه."
          : "حُفظت ليراجعها شخص. وفي المواقع التي فيها أداة فحص، يبحث ذكاء اصطناعي عن المصادر ويحكم حكمًا مبدئيًّا أولًا."
    } ولا تُعدّ الإجابة خاطئة لمجرد أنها ليست في القائمة.`,
  about3:
    "حُكم على ندرة كل إجابة مرة واحدة حين أُضيفت، ولا يتغيّر ذلك أبدًا: الإجابة نفسها لها دائمًا النقاط نفسها، أيًّا كان قائلها وكم مرة قيلت. والإجابة التي تُقبل لاحقًا، بأداة الفحص أو بمراجِع، تُعطى ندرتها مرة واحدة عند قبولها.",
  about4:
    "الألقاب: العامّي، وطالب العلم، والعالم، والمفتي، والمفتي العام، وشيخ الإسلام، تسميات لعب لمدى ندرة الإجابة ولمدى تقدّمك. وليست مؤهلات دينية ولا شهادات علمية.",
  about5:
    "اللآلئ درجات حقيقية من تجارة لؤلؤ الخليج، إلا «درّة العلم» فهي لؤلؤة أسطورية اختُرعت لهذه اللعبة. وفكرة الإجابات النادرة مستوحاة من ألعاب الكلمات اليومية، أما الرسوم والأسئلة والبرمجة هنا فأصيلة.",
  about6:
    "الأسئلة والإجابات وملاحظاتها مكتوبة بالعربية والإنجليزية كما جاءت في قائمة الأسئلة. وفي الأردية تظهر الأسئلة والإجابات مترجمةً ترجمةً لم يراجعها بعدُ علماء يتقنون الأردية، والإجابات الصحيحة ودرجاتها ونقاطها واحدة في كل لغة.",

  replayNumber: (n: number) => `إعادة الغوصة رقم ${n}`,
  everyoneOnDive: (n: number) => `الجميع في الغوصة رقم ${n}`,
  crowdAria: (points: number, dive: number) => `نتيجتك ${points} مقارنةً بنتائج الجميع في الغوصة رقم ${dive}`,
  crowdPlace: (place: number, of: number, isToday: boolean, dive: number) => `أنت في المركز ${num(place)} من أصل ${num(of)} ${isToday ? "اليوم" : `في الغوصة رقم ${dive}`}.`,
  crowdNotDeeper: (isToday: boolean, dive: number) => `لم تكن أعمق من ${isToday ? "غوّاصي اليوم" : `غوّاصي الغوصة رقم ${dive}`} الآخرين بعد.`,
  crowdDeeper: (percent: number, isToday: boolean, dive: number) => `أعمق من ${percent}% من ${isToday ? "غوّاصي اليوم" : `غوّاصي الغوصة رقم ${dive}`}.`,
  crowdFromReal: (plays: number) => `من ${arCount(plays, "غوصة واحدة مكتملة", "غوصتين مكتملتين", "غوصات مكتملة", "غوصة مكتملة")}.`,
  crowdEstimated: (min: number, plays: number) =>
    `تقدير من أسئلة هذه الغوصة إلى أن يكملها ${min} غوّاصًا${plays > 0 ? ` (${num(plays)} حتى الآن)` : ""}.`,
  streakSaved: (dive: number, n: number) => `(استُعمل منقذ السلسلة للغوصة رقم ${dive}: يُعفى عن يوم فائت واحد في كل ${n} غوصة)`,
  pastDives: "الغوصات السابقة",
  pastDivesText: "كل الغوصات اليومية حتى الآن. الإعادة غوصة تدريبية: لا تغيّر سلسلة أيامك.",
  replayBest: (n: number) => `أفضل إعادة ${n}`,
  notPlayed: "لم تُلعب",
  showAll: (n: number) => `اعرضها كلها (${num(n)})`,
  diveCouldNotLoad: (n: number) => `تعذّر تحميل الغوصة رقم ${n}. تحقّق من اتصالك وحاول مرة أخرى.`,
  finishCurrentFirst: "أكمل الغوصة التي أنت فيها أولًا.",
  subject: "الموضوع",
  everySubject: "كل المواضيع (سبعة مختلفة)",
  dailyUnderway: "غوصة اليوم جارية",
  practiceUnderway: "غوصتك التدريبية جارية",
  breathStillRunning: (s: number) => `نَفَسك ما زال ينفد: ${s === 1 ? "بقيت ثانية واحدة" : s === 2 ? "بقيت ثانيتان" : `بقيت ${s} ${s <= 10 ? "ثوانٍ" : "ثانية"}`}.`,
  breathIsPaused: "نَفَسك متوقف.",
  backToTheDive: "العودة إلى الغوصة",
  leaveIt: "اتركها",
  leaveAskTitle: "هل تغادر الغوصة؟",
  leaveAskDaily: "نَفَسك متوقف والسؤال مخفيّ ريثما تقرّر. المغادرة تتخطّى هذا السؤال، ويمكنك متابعة السؤال التالي لاحقًا اليوم.",
  leaveAskPractice: "نَفَسك متوقف والسؤال مخفيّ ريثما تقرّر. المغادرة تُنهي هذه الغوصة التدريبية.",
  stayAndDive: "ابقَ وتابع الغوص",
  skipAndLeave: "تخطَّه وغادر",
  leaveTheDive: "غادر الغوصة",

  challengeTitle: "تحدّاك صديق",
  challengeText: (n: number, points: number | null) =>
    `غُص في الأسئلة نفسها (${num(n)}) غوصةً تدريبية${points !== null ? `، وحاول أن تتجاوز نتيجته: ${arCount(points, "نقطة واحدة", "نقطتان", "نقاط", "نقطة")}` : ""}.`,
  takeChallenge: "اقبل التحدي",
  notNow: "ليس الآن",
  linkCopied: "نُسخ الرابط",
  copyChallengeLink: "انسخ رابط التحدي",
  challengeLinkAria: "رابط التحدي، جاهز للنسخ",
  challengeScored: (points: number) => `تحدّي صديق: نتيجتك ${arCount(points, "نقطة واحدة", "نقطتان", "نقاط", "نقطة")}.`,
  challengerScored: (points: number) => `نتيجة من تحدّاك ${arCount(points, "نقطة واحدة", "نقطتان", "نقاط", "نقطة")}.`,
  youWentDeeper: "غصتَ أعمق.",
  theyWentDeeper: "غاص أعمق منك هذه المرة.",
  aTie: "تعادل، إلى المتر.",

  diveWithFriends: "غُص مع أصدقائك",
  friendsIntro: "تسابق مع أصدقائك أو عائلتك في الغوصة اليومية: أنشئ مجموعة خاصة وأرسل رابطها، أو انضم إلى مجموعة برمزها.",
  makeAGroup: "أنشئ مجموعة",
  joinWithCode: "انضم برمز",
  groupName: "اسم المجموعة",
  groupNamePlaceholder: "العائلة، الصف، المسجد…",
  inviteCodeOrLink: "رمز الدعوة أو رابطها",
  yourNickname: "لقبك في المجموعة",
  makeTheGroup: "أنشئ المجموعة",
  join: "انضم",
  cancel: "إلغاء",
  friendsNote: "لا تُحتسب إلا الغوصات اليومية. يرى لقبك ومجاميعك اليومية كلُّ من لديه رمز المجموعة، ومغادرتك تحذفها.",
  yourGroupsOn: (n: number) => `مجموعاتك في الغوصة رقم ${n}`,
  weeksBest: (names: ReactNode, week: number): ReactNode => (
    <>
      أفضل غوّاص هذا الأسبوع: {names}، {arCount(week, "نقطة واحدة", "نقطتان", "نقاط", "نقطة")} منذ يوم الاثنين
    </>
  ),
  boardYou: "(أنت)",
  notYet: "لم يغُص بعد",
  weekSinceMonday: "الغوصات اليومية منذ يوم الاثنين",
  weekPoints: (n: number) => `الأسبوع ${num(n)}`,
  groupCode: (code: string) => `الرمز ${code}`,
  loadingBoard: "جارٍ تحميل لوحة اليوم…",
  copyInviteLink: "انسخ رابط الدعوة",
  leaveGroupConfirm: (name: string) => `هل تغادر «${name}»؟ سيُحذف لقبك ونتائجك فيها.`,
  leave: "غادر",
  groupErrors: {
    offline: "تعذّر الوصول إلى الخادم. تحقّق من اتصالك وحاول مرة أخرى.",
    bad_request: "يلزم اسم للمجموعة ولقب لك.",
    too_many_groups: "أُنشئت مجموعات كثيرة من هنا اليوم.",
    too_many_joins: "انضممتَ إلى مجموعات كثيرة من هنا خلال هذه الساعة.",
    no_group: "لا توجد مجموعة بهذا الرمز.",
    group_full: "هذه المجموعة ممتلئة.",
    nickname_taken: "في هذه المجموعة شخص يحمل هذا اللقب.",
    other: "لم ينجح ذلك. حاول لاحقًا.",
  },

  privacy: "الخصوصية",
  privacyIntro:
    "لا حسابات ولا إعلانات ولا تتبّع. غوصاتك والأسئلة التي طُرحت عليك وسلسلة أيامك ورتبتك وإعداداتك محفوظة في هذا المتصفح فقط. وفي الإعدادات نسخة احتياطية يمكنك تنزيلها، وزرٌّ يحذف غوصاتك وقائمة الأسئلة التي طُرحت عليك وسلسلة أيامك ورتبتك. أما إعداداتك ومجموعات أصدقائك واسمك ومفتاحك في الحلقة فتبقى حتى تمسح بيانات هذا الموقع من متصفحك.",
  privacyKept:
    "حين تعطي إجابة ليست في قائمة السؤال، يحتفظ الموقع بالنص الذي كتبتَه وبالسؤال الذي كان له، ليُفحص ويُضاف للجميع. ولا يُربط بك: لا يُحفظ معه اسم ولا حساب ولا عنوان.",
  privacyChecker: (service: string | null, searches: boolean, gemini: boolean) =>
    `ولفحص مثل هذه الإجابة، يرسل الموقع السؤال وإجابتك، ولا شيء عنك، إلى خدمة ذكاء اصطناعي (${service || "مزوّد ذكاء اصطناعي"})${searches ? " تبحث في الإنترنت عن مصادر" : ""}.${gemini ? " وقد تحتفظ Google بما يُرسل إليها وتستعمله لتحسين منتجاتها، فلا تكتب شيئًا شخصيًّا في إجابتك." : ""}`,
  privacyAbuse:
    "ولمنع إساءة الاستعمال، يعدّ الموقع ما يرد من كل عنوان شبكة: الإجابات وتقارير الأخطاء والحلقات الجديدة والانضمام إلى المجموعات في الساعة، والزيارات والنتائج والمجموعات الجديدة في اليوم. ويستعمل صيغة مشوَّشة من العنوان تتغيّر كل يوم، ولا يخزّن العنوان نفسه أبدًا. ويُحذف كل عدد خلال ساعة تقريبًا من انتهاء ساعته أو يومه.",
  privacyStrings:
    "في لعبة الحلقة يحتفظ الموقع بالاسم الذي تختاره وبإجاباتك وبالنتائج ما دامت اللعبة قائمة، ويرى كل من فيها إجاباتك بعد انتهاء كل سؤال. ويحتفظ جهازك بمفتاح عشوائي لتعود إليها. وتُنسى الحلقة بعد ساعة من مغادرة الجميع. والإجابات التي ليست في قائمتنا تُفحص وتُحفظ كغيرها.",
  privacyGroups:
    "إن أنشأتَ مجموعة للغوص مع أصدقائك أو انضممتَ إليها، يحتفظ الموقع باسم المجموعة وباللقب الذي تختاره وبمجاميع غوصاتك اليومية (رقم الغوصة والنقاط، لآخر 60 غوصة). ويراها كل من لديه رمز المجموعة. ويحتفظ جهازك بمفتاح خاص يثبت أنك في المجموعة، ولا يخزّن الموقع منه إلا صيغة مشوَّشة. ومغادرتك المجموعة تحذف لقبك ومجاميعك منها، والمجموعة التي لا يبقى فيها أحد تُحذف.",
  privacyTally:
    "حين تُكمل غوصة يومية، يُضاف رقمها ومجموعك (مثلًا «الغوصة رقم 3، 145 نقطة») إلى إحصاء مجهول الهوية، لتخبرك اللعبة بعمق غوصك مقارنةً بالجميع. والغوصة في الوضع السهل تُعلَّم بذلك وتُحصى وحدها. ولا يُرسل معه شيء آخر.",
  privacyVisits:
    "ولمعرفة عدد من يستعملون اللعبة وهل يعودون إليها، يُخبر متصفحك الموقع مرة في اليوم بأنه فتحها، ومرة بأنك لعبت: في كم يوم مختلف، وقبل كم يوم لعبت أول مرة وآخر مرة (مثلًا «غوصة، اليوم الثالث، أول لعب قبل 5 أيام»). ويخبره كذلك حين تبدأ غوصة يومية وحين تُكملها. وهذه التواريخ يحتفظ بها هذا المتصفح نفسه، ولا يفعل الموقع إلا جمع الأعداد، لتحسين اللعبة. ولا يُعطى لك رقم لاعب، ولا يُرسل معها ما يدل عليك أو على جهازك، غير أن صيغة مشوَّشة من عنوان الشبكة تُستعمل لمنع إساءة الاستعمال كما سبق. ولا تُحصى المتصفحات التي فُعّل فيها خيار التحكم العالمي في الخصوصية، ويمكنك إيقاف ذلك من هنا:",
  countMe: "احتساب زياراتي",
  countMeHint: "عند الإيقاف: لا يرسل هذا المتصفح شيئًا من هذه الأعداد، ويحذف ما احتفظ به منها. وتعمل اللعبة كما هي.",
  privacyErrors:
    "إن واجهت اللعبة خطأً، فقد ترسل رسالة الخطأ والصفحة التي وقع فيها (لا ما كتبتَه أبدًا) إلى سجلات الموقع، وتُحفظ بضعة أيام. والموقع مستضاف لدى Cloudflare، وهي تتعامل مع الطلبات كما يفعل أيّ مستضيف للمواقع.",
  privacyContact: (link: ReactNode): ReactNode => (
    <>
      لديك سؤال، أو تريد حذف إجابة كتبتَها؟ راسل {link} واذكر السؤال وما كتبتَه.
    </>
  ),
  privacyOffline:
    "هذه النسخة من اللعبة ليس لها خادم: لا يخرج شيء مما تكتبه من هذا المتصفح. والإجابات التي ليست في قائمة تُحفظ هنا بانتظار المراجعة.",
  privacyChallenge: "لا يحمل رابط التحدي إلا الأسئلة ونتيجتك. ومن ترسله إليه يرى ذلك فقط، ولا شيء غيره.",
  privacyEnglishPrevails: "هذه ترجمة؛ والنص الإنجليزي لهذه الصفحة هو المعتمد.",

  titles: {
    layman: "العامّي",
    talib: "طالب العلم",
    alim: "العالم",
    mufti: "المفتي",
    muftiAmm: "المفتي العام",
    shaykhAlIslam: "شيخ الإسلام",
  },
  gradeDescriptions: {
    layman: "إجابة يكاد يعرفها أيّ أحد",
    talib: "إجابة معروفة",
    alim: "إجابة جيدة تحتاج شيئًا من العلم",
    mufti: "إجابة غير شائعة",
    muftiAmm: "إجابة نادرة",
    shaykhAlIslam: "إجابة نادرة جدًّا",
  },
  stageLines: {
    shallows: "ماء مشمس فوق الرمل والأعشاب البحرية. من هنا يبدأ كل غوّاص.",
    banks: "سمّى غوّاصو الخليج مغاصات المحار «الهيرات». ومن هنا يبدأ اللؤلؤ الجيد.",
    reefs: "حواف مرجانية وسلاحف: إجابات لا تخطر لكثير من الناس.",
    deep: "ماء أزرق لا قاع له في مدى البصر. لا تحملك فيه إلا الإجابات غير الشائعة.",
    darkness: "﴿ظُلُمَاتٌ بَعْضُهَا فَوْقَ بَعْضٍ﴾ (النور: 40). لا تبلغ هذا العمق إلا الإجابات النادرة.",
    shoreless: "بحر لا ساحل له في مدى البصر. قليل جدًّا من الغوّاصين يبلغون هذا العمق.",
  },
  pearlRarity: {
    empty: "بلا لؤلؤة",
    majhulah: "شائعة",
    badlah: "غير شائعة",
    qulwah: "نادرة",
    jiwan: "نادرة جدًّا",
    danah: "استثنائية",
    durrah: "أسطورية",
  },
  pearlDescriptions: {
    empty: "كثير من المحار لا لؤلؤ فيه أصلًا، وفي بعض الأيام لم يخرج طاقم كامل بلؤلؤة واحدة.",
    majhulah: "«المجهولة»: لؤلؤة كبيرة غير منتظمة الشكل. وكان التجار يقولون إن بعضها قد يُخفي تحت سطحه لؤلؤة كاملة.",
    badlah: "لؤلؤة جيدة غير تامّة الاستدارة. وقد عدّها تجار الخليج خامسة في الجودة.",
    qulwah: "ليست تامّة الاستدارة، لكنها تُعدّ من الدرجات الجيدة للؤلؤ الخليج.",
    jiwan: "بيضاء مشوبة بحمرة وردية، تامّة الاستدارة، صافية البريق: اللؤلؤة التي جعلها التجار مثالًا يُحتذى.",
    danah: "كبيرة مستديرة متساوية: أعلى درجات التصنيف التقليدي. والكاملة منها تظل تتدحرج على السطح المستوي.",
    durrah: "درّة العلم: لؤلؤة أسطورية صُنعت لهذه اللعبة. لا توجد لؤلؤة بهذا الاسم في تجارة اللؤلؤ الحقيقية.",
  },

  achievements: {
    "full-catch": (n: number) => ["صيد كامل", `كانت الإجابات كلها صحيحة (${num(n)}).`],
    "no-easy-answers": () => ["لا إجابات سهلة", "كل إجابة صحيحة كانت بدرجة «العالم» أو أندر."],
    "three-rare": (n: number) => ["علم عميق", `${arCount(n, "إجابة واحدة", "إجابتان", "إجابات", "إجابة")} بدرجة «المفتي» أو أندر.`],
    "two-shaykh": (n: number) => ["عودة إلى الأعماق", `${arCount(n, "إجابة واحدة", "إجابتان", "إجابات", "إجابة")} بدرجة «شيخ الإسلام» في غوصة واحدة.`],
    "one-shaykh": () => ["إجابة بدرجة «شيخ الإسلام»", "إجابة لا يكاد يعطيها أحد."],
    archive: (n: number) => [
      "أبعد من القائمة",
      `${arCount(n, "إجابة صحيحة واحدة لم تكن", "إجابتان صحيحتان لم تكونا", "إجابات صحيحة لم تكن", "إجابة صحيحة لم تكن")} في القائمة المعتمدة.`,
    ],
    deepest: (n: number) => ["أعمق غوصاتك حتى الآن", `أعمق من غوصاتك السابقة كلها على هذا الجهاز (${arCount(n, "غوصة واحدة", "غوصتان", "غوصات", "غوصة")}).`],
    legendary: () => ["اللؤلؤة الأسطورية", "بلغتَ البحر الذي لا ساحل له، وصعدتَ بدرّة العلم."],
  },
};

export const MESSAGES: Record<Lang, Messages> = { en, ar, ur };
