// Every piece of interface text in Urdu. The same keys as `en` in messages.tsx, which is the
// reference (TypeScript checks the keys; messages.test.ts checks that nothing is empty or left in
// English). The Urdu of the questions and answers is in content/urdu/.
//
// Loaded with the rest of the interface text; the questions' Urdu and the Urdu typeface are
// fetched only by players who choose Urdu (src/lib/urdu.ts).

import type { ReactNode } from "react";
import type { Messages } from "./messages";
import { reasonInUrdu } from "./reasons";
import { sourceUr } from "./sourceUr";

const num = (n: number) => n.toLocaleString("en-GB");
const dives = (n: number) => `${num(n)} ${n === 1 ? "غوطہ" : "غوطے"}`;
const questions = (n: number) => `${num(n)} ${n === 1 ? "سوال" : "سوالات"}`;

/** Pending reasons that only repeat what the "not on our list yet" notice already says. */
const GENERIC_PENDING_REASONS = new Set(["Saved for a reviewer to check.", "Could not be confirmed: saved for a reviewer."]);

function SourceInUrdu({ source }: { source: string }) {
  const { before, names, after } = sourceUr(source);
  return (
    <>
      حوالہ: {before} {names && <bdi dir="ltr">{names}</bdi>} {after}
    </>
  );
}

export const ur: Messages = {
  lang: "ur",
  dir: "rtl",
  fullStop: "۔",
  locale: "ur-u-nu-latn",

  num,
  metres: (m: number) => `${num(Math.round(m))} میٹر`,
  pts: (n: number) => `${num(n)} پوائنٹ`,
  secs: (s: number) => `${s} سیکنڈ`,

  chooseTitle: "اپنی زبان چنیں",
  languageLabel: "زبان",
  languageHint: "بٹنوں، مینو اور ہدایات کی زبان۔ اردو میں سوالات بھی اردو میں ہوتے ہیں۔ جواب آپ اردو، عربی یا انگریزی میں دے سکتے ہیں۔",

  menu: "مینو",
  soundEffects: "آوازیں",
  settings: "سیٹنگز",
  close: "بند کریں",
  home: "ہوم",
  backToYourDive: "اپنے غوطے پر واپس",
  todaysResults: "آج کا نتیجہ",
  startDive: (n: number) => `غوطہ نمبر ${n} شروع کریں`,
  todaysDive: "آج کا غوطہ",
  practiceDive: "مشقی غوطہ",
  leavePractice: "یہ مشقی غوطہ چھوڑیں",
  howToPlay: "کھیلنے کا طریقہ",
  ranksAndGrades: "رتبے اور درجے",
  aboutTheAnswers: "جوابات کے بارے میں",
  dailyStillOpen: "آج کا غوطہ ابھی باقی ہے۔ مشقی غوطہ شروع کرنے کے لیے پہلے اسے مکمل کریں۔",
  gameNav: "کھیل",

  on: "آن",
  off: "آف",
  soundHint: "گنتی اور آپ کے جوابات کے لیے پرانے کھیلوں جیسی چھوٹی آوازیں۔",
  screenLines: "اسکرین کی لکیریں",
  screenLinesHint: "پرانے مانیٹر کی طرح اسکرین پر ہلکی لکیریں۔",
  arabicPrompts: "سوال عربی میں بھی",
  arabicPromptsHint: "ہر سوال کے نیچے اس کی عربی بھی دکھائیں۔",
  easyMode: "آسان موڈ",
  easyModeHint: (read: number, answer: number) =>
    `نئے کھلاڑیوں کے لیے: روزانہ کے اور مشقی غوطے میں صرف ایسے سوال آتے ہیں جن کے بہت سے مشہور جواب ہیں، پڑھنے کے لیے ${read} سیکنڈ اور سانس ${answer} سیکنڈ کی۔ آسان غوطوں کا اپنا روزانہ کا غوطہ، اپنا سلسلہ اور اپنا موازنہ ہے، اور رتبے میں ان کے آدھے پوائنٹ گنے جاتے ہیں۔ یہ آپ کے اگلے غوطے سے شروع ہوگا۔`,
  easyDiveNumber: (n: number | null) => `آسان غوطہ نمبر ${n}`,
  easyTag: "آسان",
  modeTitle: "آپ کیسے شروع کرنا چاہیں گے؟",
  modeEasyHint: (read: number, answer: number) => `نئے ہیں؟ ایسے سوال جن کے بہت سے مشہور جواب ہیں، پڑھنے کے لیے ${read} سیکنڈ اور جواب کے لیے ${answer} سیکنڈ۔`,
  normalMode: "عام موڈ",
  modeNormalHint: (read: number, answer: number) => `تمام سوالات، مشکل بھی، پڑھنے کے لیے ${read} سیکنڈ اور جواب کے لیے ${answer} سیکنڈ۔`,
  modeNote: "آسان غوطوں کے آدھے پوائنٹ رتبے میں گنے جاتے ہیں اور یہ دوستوں کی فہرست میں نہیں آتے۔ آپ اسے سیٹنگز میں کبھی بھی بدل سکتے ہیں۔",
  room: {
    title: "حلقہ: مل کر براہِ راست غوطہ",
    intro:
      "اپنے دوستوں کو ایک حلقے میں بٹھائیں، 2 سے 10 لوگ۔ سب کو ایک ہی وقت میں ایک ہی سوال ملتا ہے اور ہر کوئی الگ جواب دیتا ہے، تین کوششوں کے ساتھ۔ کم مشہور درست جواب پر زیادہ پوائنٹ ملتے ہیں، اور سب سے تیز تین درست جوابوں کو جلدی کا بونس ملتا ہے (+15، +10، +5)۔ آخری سوال کے بعد جس کے پوائنٹ سب سے زیادہ ہوں وہ جیتتا ہے۔ ہر حلقہ نجی ہے: اس کا کوڈ دوستوں کو بھیجیں۔",
    menu: "دوستوں کے ساتھ حلقہ",
    yourName: "کھیل میں آپ کا نام",
    namePlaceholder: "آمنہ، بلال…",
    make: "حلقہ شروع کریں",
    codeLabel: "حلقے کا کوڈ",
    codePlaceholder: "ABCD",
    join: "شامل ہوں",
    roomCode: (code: string) => `حلقہ ${code}`,
    copyLink: "حلقے کا لنک کاپی کریں",
    linkCopied: "لنک کاپی ہو گیا",
    settingsTitle: "کھیل کی سیٹنگز",
    questionsSetting: "سوالات",
    secondsSetting: "ہر سوال کا وقت",
    seconds: (n: number) => `${n} سیکنڈ`,
    kindSetting: "کون سے سوالات",
    allQuestions: "تمام",
    easyQuestions: "آسان",
    settingsSummary: (count: number, seconds: number, easy: boolean) =>
      `${questions(count)}، ہر ایک کے لیے ${seconds} سیکنڈ، ${easy ? "صرف آسان سوالات" : "تمام سوالات"}۔`,
    onlyHostSettings: "سیٹنگز میزبان چنتا ہے۔",
    lobbyText: (n: number, min: number) => (n < min ? `غوطہ خوروں کا انتظار ہے: کم از کم ${min} چاہییں۔` : `${n} غوطہ خور تیار ہیں۔ سب کے آنے پر میزبان شروع کرے گا۔`),
    start: "کھیل شروع کریں",
    hostStarts: "کھیل میزبان شروع کرے گا۔",
    questionOf: (n: number, total: number) => `سوال ${n} از ${total}`,
    answerPlaceholder: "آپ کا جواب",
    send: "جواب دیں",
    triesLeft: (n: number) => `${n} ${n === 1 ? "کوشش" : "کوششیں"} باقی`,
    wrongTry: (text: string) => `${text} درست نہیں۔`,
    unsure: (text: string) => `ہم ${text} کی تصدیق نہیں کر سکے، اس لیے یہاں اس پر پوائنٹ نہیں ملے۔ یہ ایک کوشش گنی گئی۔`,
    tooSlow: (text: string) => `${text} کی جانچ وقت پر نہیں ہو سکی، اس لیے یہ ایک کوشش گنی گئی۔`,
    checking: "آپ کا جواب جانچا جا رہا ہے…",
    youAnswered: (text: string, detail: string) => `آپ کا جواب: ${text} (${detail})۔ دوسروں کا انتظار ہے…`,
    outOfTries: "اس سوال پر کوئی کوشش باقی نہیں۔ دوسروں کا انتظار ہے…",
    timeUp: "وقت ختم!",
    statusDone: "جواب دے دیا",
    statusTyping: "لکھ رہے ہیں…",
    statusThinking: "سوچ رہے ہیں",
    revealTitle: (n: number) => `سوال ${n} کے جوابات`,
    noAnswer: "کوئی جواب نہیں",
    gradePoints: (grade: string, points: number) => `${grade}، +${points}`,
    speedBonus: (n: number) => `جلدی کا بونس +${n}`,
    nextIn: (seconds: number, last: boolean) => (last ? `آخری نتیجہ ${seconds} سیکنڈ میں…` : `اگلا سوال ${seconds} سیکنڈ میں…`),
    nextNow: (last: boolean): string => (last ? "آخری نتیجہ دکھائیں" : "اگلا سوال"),
    points: (n: number) => `${n} پوائنٹ`,
    you: "(آپ)",
    host: "میزبان",
    away: "غیر حاضر",
    winner: (name: string) => `${name} جیت گئے!`,
    youWin: "آپ جیت گئے!",
    tie: (names: string) => `برابر: ${names}!`,
    finalScores: "آخری نتیجہ",
    rematch: "دوبارہ کھیلیں",
    leave: "حلقہ چھوڑیں",
    reconnecting: "دوبارہ رابطہ ہو رہا ہے…",
    errors: {
      full: "یہ حلقہ بھر چکا ہے (10 غوطہ خور)۔",
      started: "یہ کھیل شروع ہو چکا ہے۔ اگلے کا انتظار کریں یا اپنا حلقہ شروع کریں۔",
      no_name: "پہلے اپنا نام لکھیں۔",
      not_host: "یہ صرف میزبان کر سکتا ہے۔",
      too_few: "کم از کم 2 غوطہ خور چاہییں۔",
      no_questions: "سوالات نہیں مل سکے۔ دوبارہ کوشش کریں۔",
      no_room: "اس کوڈ کا کوئی حلقہ نہیں ہے (سب کے جانے کے ایک گھنٹے بعد حلقہ ختم ہو جاتا ہے)۔",
      offline: "سرور سے رابطہ نہیں ہو سکا۔ اپنا انٹرنیٹ دیکھیں اور دوبارہ کوشش کریں۔",
      too_many_rooms: "اس گھنٹے میں یہاں سے بہت زیادہ حلقے شروع ہو چکے ہیں۔",
      other: "یہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔",
    } as Record<string, string>,
  },
  shareEasy: " (آسان موڈ)",
  yourDivesHere: "اس ڈیوائس پر آپ کے غوطے",
  nothingSaved: "ابھی کچھ محفوظ نہیں۔ آپ کے غوطے اسی براؤزر میں رہتے ہیں؛ کوئی اکاؤنٹ نہیں ہے۔",
  divesSaved: (n: number) => `اس براؤزر میں ${dives(n)} محفوظ ہیں۔ کوئی اکاؤنٹ نہیں ہے۔`,
  deleteConfirm: (n: number) => `${dives(n)}، آج کا نتیجہ، لگاتار دن اور رتبے کی پیش رفت، سب حذف کر دیں؟`,
  deleteMyDives: "میرے غوطے حذف کریں",
  keepThem: "رہنے دیں",
  backupTitle: "اپنی پیش رفت کا بیک اپ",
  backupHint: "آپ کے غوطے اور رتبہ صرف اسی براؤزر میں ہیں۔ انہیں دوسری ڈیوائس یا براؤزر پر لے جانے کے لیے بیک اپ ڈاؤن لوڈ کریں۔",
  downloadBackup: "بیک اپ ڈاؤن لوڈ کریں",
  restoreFromFile: "فائل سے بحال کریں",
  backupSaved: "بیک اپ محفوظ ہو گیا۔ فائل سنبھال کر رکھیں۔",
  backupNotSaved: "بیک اپ محفوظ نہیں ہوا۔",
  backupCantSave: "یہاں سے فائل محفوظ نہیں ہو سکتی۔ بیک اپ ڈاؤن لوڈ کرنے کے لیے کھیل کو براؤزر میں کھولیں۔",
  backupDownloaded: "بیک اپ ڈاؤن لوڈ ہو گیا۔ فائل سنبھال کر رکھیں۔",
  restored: (n: number) => `بیک اپ سے ${dives(n)} بحال ہو گئے۔`,
  backupUnreadable: "یہ فائل بیک اپ کے طور پر نہیں پڑھی جا سکی۔",
  backupErrors: {
    not_backup: "یہ فائل غوّاص العلم کا بیک اپ نہیں ہے۔",
    bad_dives: "اس بیک اپ کے غوطے نہیں پڑھے جا سکے۔",
    bad_rank: "اس بیک اپ میں رتبے کی پیش رفت نہیں پڑھی جا سکی۔",
  },

  tagline: "سات سوال، ہر ایک کے کئی درست جواب۔ جواب جتنا کم مشہور ہوگا، آپ اتنا گہرا اتریں گے اور اتنا ہی عمدہ موتی لائیں گے۔",
  continueToday: "آج کا غوطہ جاری رکھیں ▼",
  todaysReport: "آج کے غوطے کی رپورٹ",
  beginDescent: "▼ غوطہ شروع کریں ▼",
  today: "آج",
  todayDate: (date: string) => `آج، ${date}`,
  findingToday: "آج کا غوطہ تلاش ہو رہا ہے…",
  diveNumber: (n: number | null) => `غوطہ نمبر ${n}`,
  dailyOnQuestion: (round: number, total: number) => `آپ سوال ${round} از ${total} پر ہیں۔ آپ کی غیر موجودگی میں بھی سانس چلتی رہی۔`,
  dailyDone: (depth: string, points: number): ReactNode => (
    <>
      مکمل: آپ {points} پوائنٹ کے ساتھ <strong className="depth-text">{depth}</strong> تک پہنچے۔
    </>
  ),
  answersByGradeAria: "درجوں کے حساب سے آپ کے جوابات",
  noPoints: "کوئی پوائنٹ نہیں",
  dailyIntro: (q: number, read: number, answer: number) =>
    `${questions(q)}، آج سب کے لیے ایک جیسے۔ پڑھنے کے لیے ${read} سیکنڈ، جواب کے لیے ${answer} سیکنڈ کی سانس۔ دن میں ایک غوطہ۔`,
  finishPracticeFirst: "پہلے اپنا مشقی غوطہ مکمل کریں۔",
  streak: (n: number) => `لگاتار: ${n} دن`,
  practiceTitle: "مشقی غوطے",
  practiceText: (count: number) => `جتنے چاہیں، تمام ${count} سوالات میں سے یا کسی ایک مضمون سے۔ آپ کے رتبے میں ان کے آدھے پوائنٹ گنے جاتے ہیں۔`,
  continuePractice: "مشقی غوطہ جاری رکھیں",
  finishTodayFirst: "پہلے آج کا غوطہ مکمل کریں۔",
  gradesTitle: "کون سا جواب کتنا گہرا لے جاتا ہے",
  gradesNote:
    "جواب کا درجہ اس بات سے طے ہوتا ہے کہ وہ کتنا کم مشہور ہے، اور یہ ہر جواب کے لیے ایک ہی بار طے ہوا ہے: ایک ہی جواب کو ہمیشہ ایک ہی درجہ ملتا ہے۔ غلط جواب یا جواب نہ دینے پر کچھ نہیں ملتا۔ یہ لقب کھیل میں صرف کم یابی کے نام ہیں، کوئی سند نہیں۔",
  stagesTitle: "سمندر اور اس کے موتی",
  legendary: "افسانوی",
  stagesNote:
    "آپ کتنا گہرا جائیں گے، یہ آپ کے پوائنٹ طے کرتے ہیں (ایک پوائنٹ پر 10 میٹر)، اور آپ جس سب سے گہرے مرحلے تک پہنچیں وہ طے کرتا ہے کہ آپ کون سا موتی لائیں گے۔ پانچ خلیج کے موتیوں کی اصلی قسمیں ہیں؛ دُرّۃ العلم اس کھیل کے لیے بنایا گیا افسانوی موتی ہے۔",
  eachQuestion: "ہر سوال",
  step1: (s: number) => `اسے پڑھیں: ${s} سیکنڈ۔`,
  step2: (s: number) => `سانس ختم ہونے سے پہلے ایک جواب لکھیں، اردو، عربی یا انگریزی میں: ${s} سیکنڈ۔`,
  step3: "اپنے درجے کے مطابق نیچے اتریں اور اگلے سوال کی طرف غوطہ لگائیں۔",
  fullRules: "تمام قواعد",
  draftNote:
    "سوالات ابھی مسودے ہیں، ہر جواب کا حوالہ موجود ہے اور علما کی نظرثانی باقی ہے۔ جو جواب ہماری فہرست میں نہ ہو اسے صرف اس وجہ سے غلط نہیں کہا جاتا: اسے جانچا جاتا ہے یا کسی شخص کی نظرثانی کے لیے رکھ لیا جاتا ہے۔",

  noDiveUnderWay: "کوئی غوطہ جاری نہیں",
  backToBoat: "کشتی پر واپس",
  diveIsOver: "یہ غوطہ مکمل ہو گیا",
  seeYourReport: "اپنے غوطے کی رپورٹ دیکھیں",
  aboard: "کشتی پر سوار",
  overTheSide: "پانی میں کود!",
  srResult: (title: string, points: number) => `${title} کے درجے کا جواب، ${points} پوائنٹ۔`,
  youReach: "آپ پہنچے",
  depth: "گہرائی",
  points: "پوائنٹ",
  questionOf: (n: number, total: number) => `سوال ${n} از ${total}`,
  toNextStage: (metres: string, stage: string) => `${stage} تک ${metres}`,
  deepestStage: "سب سے گہرا مرحلہ",
  progressNextStage: "اگلے مرحلے تک پیش رفت",
  opensInAria: (s: number) => `جواب کا خانہ ${s} سیکنڈ میں کھلے گا`,
  readQuestion: (s: number) => `سوال پڑھیں۔ جواب کا خانہ ${s} سیکنڈ میں کھلے گا۔`,
  secondsLeft: (s: number) => `${s} سیکنڈ باقی`,
  paused: "رکی ہوئی",
  breath: "سانس",
  breathLeftAria: (s: number) => `${s} سیکنڈ کی سانس باقی`,
  keepThisAnswer: "یہی جواب رکھیں",
  skip: "چھوڑیں",
  yourAnswer: "آپ کا جواب",
  getReady: "تیار ہو جائیں…",
  tryDifferentPlaceholder: "کوئی اور جواب لکھیں",
  typeYourAnswer: "اپنا جواب لکھیں",
  answer: "جواب",
  reason: (reason, reasonAr, kind, reasonUr) => reasonInUrdu(reason, reasonUr, kind),
  // The question files' near-miss notes have an Urdu version (content/urdu/). One without it (an
  // older saved dive, or a new question) shows an Urdu line, then the English note.
  nearMissNote: (note: string, noteAr?: string | null, noteUr?: string | null): ReactNode =>
    noteUr ? (
      <span dir="auto">{noteUr}</span>
    ) : (
      <>
        {reasonInUrdu(note, null, "nearMiss")}{" "}
        <span dir="ltr" lang="en">
          {note}
        </span>
      </>
    ),
  ambiguousNotice: (typed: ReactNode, books: ReactNode): ReactNode => (
    <>
      {typed} ایک سے زیادہ کتابوں کا نام ہو سکتا ہے: {books}۔ مصنف کا نام بھی لکھیں۔
    </>
  ),
  wrongNotice: (typed: ReactNode, reason: ReactNode): ReactNode => (
    <>
      {typed} درست نہیں۔{reason ? <> <span dir="auto">{reason}</span></> : null} <strong>جب تک سانس باقی ہے کوئی اور جواب لکھیں۔</strong>
    </>
  ),
  notOnListNotice: (typed: ReactNode, reason: string | null, online: boolean): ReactNode => (
    <>
      {typed} ابھی ہماری فہرست میں نہیں ہے۔{" "}
      {online ? "اسے نظرثانی کے لیے محفوظ کر لیا گیا ہے، اس لیے یہ غلط نہیں گنا جائے گا۔" : "کھیل کی یہ کاپی اسے جانچ نہیں سکتی، اس لیے یہ غلط نہیں گنا جائے گا۔"}{" "}
      {reason && !GENERIC_PENDING_REASONS.has(reason) && (
        <>
          <span dir="auto">{reason}</span>{" "}
        </>
      )}
      کوئی اور جواب لکھیں، یا یہی رکھیں۔
    </>
  ),
  checking: (typed: ReactNode): ReactNode => (
    <>
      {typed} کو جواب جانچنے والا پروگرام جانچ رہا ہے۔ آپ کی سانس رکی ہوئی ہے۔
    </>
  ),
  suggestNotice: (typed: ReactNode, suggestion: ReactNode): ReactNode => (
    <>
      {typed} ہماری فہرست میں نہیں ہے۔ کیا آپ کی مراد {suggestion} ہے؟
    </>
  ),
  suggestYes: "جی ہاں، یہی",
  suggestNo: "نہیں، جو لکھا ہے وہی مراد ہے",
  answerCount: (n: number, max: number) => `${max} میں سے ${n} حروف`,
  hearArabicAria: (text: string) => `«${text}» عربی میں سنیں`,
  hearArabicTitle: "عربی میں سنیں",
  pipScored: (title: string, points: number) => `${title}، ${points} پوائنٹ`,
  pipPending: "نظرثانی کے لیے محفوظ",
  noPointsLower: "کوئی پوائنٹ نہیں",
  pipNow: "ابھی",
  pipToCome: "آنے والا",
  pipLabel: (i: number, label: string) => `سوال ${i}: ${label}`,
  awaitingReview: "نظرثانی کا انتظار",
  skipped: "چھوڑ دیا",
  outOfBreath: "سانس ختم",
  notAccepted: "قبول نہیں ہوا",
  gradeLine: (description: string, points: number, metres: string) => `${description}: ${points} پوائنٹ، ${metres} نیچے۔`,
  youTyped: (typed: ReactNode, method: string | null | undefined): ReactNode => (
    <>
      آپ نے {typed} لکھا
      {method === "close"
        ? "، جو قریب کی املا ہے۔"
        : method === "suggested"
          ? " اور بتایا کہ آپ کی مراد یہی تھی۔"
          : method === "keyword"
            ? "، جو اسی کا بیان ہے۔"
            : method === "fuller"
              ? "، جو نام کی پوری شکل ہے۔"
              : "۔"}
    </>
  ),
  pendingOnline: "یہ ہماری فہرست میں نہیں ہے اور ابھی جانچا نہیں جا سکا، اس لیے نظرثانی کے لیے محفوظ ہے۔ اسے غلط نہیں گنا گیا۔",
  pendingOffline: "یہ ہماری فہرست میں نہیں ہے، اور کھیل کی یہ کاپی اسے جانچ نہیں سکتی۔ اسے غلط نہیں گنا گیا۔",
  verdictVerified: "اصل فہرست میں نہیں تھا، مگر ایک نظرثانی کرنے والے نے اس کی تصدیق کی ہے۔",
  verdictReviewerRejected: "ایک نظرثانی کرنے والے نے یہ جواب رد کیا ہے۔",
  verdictAiAccepted: "اسے جواب جانچنے والے پروگرام (اے آئی) نے خود جانچا ہے۔",
  verdictAiRejected: "اسے خودکار پروگرام (اے آئی) نے رد کیا ہے۔",
  moreAboutAnswer: "اس جواب کے بارے میں مزید",
  answersThatWouldHaveCounted: "وہ جوابات جو چل جاتے",
  source: (s: string): ReactNode => <SourceInUrdu source={s} />,
  flaggedAnswer: "اس جواب پر نشان ہے کہ بھروسا کرنے سے پہلے کوئی اس کی نظرثانی کرے۔",
  rarerDeeper: "کم مشہور جوابات جو آپ کو اور گہرا لے جاتے:",
  wouldHaveCountedColon: "وہ جوابات جو چل جاتے:",
  surfaceWithPearl: "اپنے موتی کے ساتھ اوپر آئیں",
  diveOn: "آگے غوطہ لگائیں",
  fromDiversLog: "غوطہ خور کی ڈائری سے",
  pressure: (n: number) => `سطح سے ${num(n)} گنا دباؤ`,

  noReportYet: "ابھی کسی غوطے کی رپورٹ نہیں",
  finishToReport: "ایک غوطہ مکمل کریں، اس کی رپورٹ یہاں آ جائے گی۔",
  divingReport: "غوطے کی رپورٹ",
  reportTotal: (points: number, depth: number): ReactNode => (
    <>
      <span className="res-points">{points}</span> پوائنٹ، <span className="res-depth">{num(depth)} میٹر</span> نیچے
    </>
  ),
  yourAnswersByGrade: "درجوں کے حساب سے آپ کے جوابات",
  uniqueNote: "نئے درست جوابات وہ ہیں جو آپ نے اس ڈیوائس پر اپنے پچھلے غوطوں میں نہیں دیے تھے۔",
  milestones: "سنگِ میل",
  diveAgain: "دوبارہ غوطہ لگائیں (مشق)",
  yourCareerRank: "آپ کا رتبہ",
  howFarEach: "کس جواب نے کتنا گہرا پہنچایا",
  yourAnswers: "آپ کے جوابات",
  surfacedWith: "آپ یہ لے کر اوپر آئے",
  broughtUp: "آپ یہ لائے",
  noPearl: "کوئی موتی نہیں",
  realPearlGrade: "خلیج کے موتیوں کی ایک اصلی قسم",
  legendaryTag: "افسانوی: فرضی موتی جو صرف اس کھیل میں ہے",
  foundAt: (depth: string, stage: ReactNode): ReactNode => (
    <>
      {depth} کی گہرائی پر، {stage} میں ملا۔
    </>
  ),
  scoreDecided: (points: number) => `یہ موتی آپ کے ${points} پوائنٹ سے طے ہوا۔`,
  morePointsFor: (needed: number, pearl: string) => `${needed} پوائنٹ اور ہوتے تو ${pearl} ملتا۔`,
  noPearlRarer: "اس سے نایاب کوئی موتی نہیں۔",
  pearlsByPoints: "کل پوائنٹ کے حساب سے موتی",
  scholarlyTitle: "آپ کا علمی رتبہ",
  scholarlyAverage: (counted: number, average: string, title: string) =>
    `${counted === 1 ? "پوائنٹ لانے والے آپ کے ایک جواب کا درجہ" : `پوائنٹ لانے والے آپ کے ${counted} جوابات کا اوسط درجہ`} 6 میں سے ${average} ہے، جو ${title} کے سب سے قریب ہے۔`,
  scholarlyNone: "اس غوطے میں آپ کے کسی جواب پر پوائنٹ نہیں ملا، اس لیے کوئی علمی رتبہ نہیں۔",
  scholarlyScaleAria: "اوسط درجے کے حساب سے علمی رتبے",
  scholarlyFine:
    "پوائنٹ لانے والا ہر جواب اپنے درجے سے گنا جاتا ہے، عامی کے 1 سے شیخ الاسلام کے 6 تک؛ غلط جواب اور نظرثانی کے منتظر جواب شامل نہیں۔ اوسط کو قریب ترین لقب تک لایا جاتا ہے، آدھا ہو تو اوپر۔ یہ لقب کھیل کے نام ہیں، کوئی سند نہیں۔",
  gradeTableCaption: "درجوں کے حساب سے جوابات اور پوائنٹ",
  grade: "درجہ",
  answers: "جوابات",
  each: (n: number) => `ہر ایک ${n}`,
  total: "کل",
  factSubmitted: "دیے گئے جوابات",
  factCorrect: "درست جوابات",
  factUnique: "نئے درست جوابات",
  factPending: "نظرثانی کے منتظر",
  factDepth: "گہرائی",
  factStage: "سب سے گہرا مرحلہ",
  stagesOfSea: "سمندر کے مرحلے",
  chartAria: (points: number, max: number) => `0 سے ${max} کے پیمانے پر آپ کے ${points} پوائنٹ، اس ڈیوائس پر آپ کے دوسرے غوطوں کے مقابلے میں`,
  you: "آپ",
  chartFirst: "اس ڈیوائس پر آپ کا پہلا غوطہ۔ ہر مکمل غوطہ اس چارٹ میں شامل ہوتا ہے۔",
  chartNotDeeper: (others: number) => `ابھی اس ڈیوائس پر آپ کے دوسرے ${dives(others)} میں سے کسی سے گہرا نہیں۔`,
  chartDeeper: (percent: number, others: number) => `اس ڈیوائس پر آپ کے دوسرے ${dives(others)} میں سے ${percent}% سے گہرا۔`,
  diveLogAria: (summary: string) => `کس جواب نے کتنا گہرا پہنچایا۔ ${summary}۔`,
  diveLogItem: (i: number, title: string | null, metres: string) => (title ? `${i}: ${title}، ${metres}` : `${i}: کوئی پوائنٹ نہیں`),
  logMetres: (m: number) => (m === 0 ? "0" : m === 1000 ? "1 کلومیٹر" : `${m} میٹر`),
  awaitingNotWrong: "نظرثانی کا انتظار: غلط نہیں گنا گیا",
  checkedAuto: " (خودکار جانچ)",
  noAnswer: "کوئی جواب نہیں",
  details: "تفصیل",
  youTypedPlain: (typed: ReactNode): ReactNode => (
    <>
      آپ نے {typed} لکھا۔
    </>
  ),
  rarerAnswers: "کم مشہور جوابات: ",
  answersCountedInclude: "چلنے والے جوابات میں یہ بھی ہیں: ",
  pointsAria: (n: number) => `${n} پوائنٹ`,
  nextDiveOpens: (n: number) => `غوطہ نمبر ${n} کھلنے میں`,
  copied: "کاپی ہو گیا",
  copyResult: "نتیجہ کاپی کریں",
  resultReadyAria: "آپ کا نتیجہ، کاپی کے لیے تیار",

  shareTitleDaily: (n: number) => `غوّاص العلم Ghawwas al-Ilm، غوطہ نمبر ${n}`,
  shareTitlePractice: "غوّاص العلم Ghawwas al-Ilm، مشقی غوطہ",
  shareDived: (metres: string, points: number, max: number) => `میں نے ${metres} گہرا غوطہ لگایا: ${max} میں سے ${points} پوائنٹ۔`,
  shareEmpty: "میرے ہاتھ خالی سیپ آئی۔",
  sharePearl: (name: string, real: boolean) => `میرے ہاتھ ${name} موتی آیا${real ? "" : " (افسانوی موتی)"}۔`,
  shareRank: (title: string, average: string) => `علمی رتبہ: ${title} (اوسط درجہ 6 میں سے ${average})۔`,
  shareNoRank: "کوئی علمی رتبہ نہیں: میرے کسی جواب پر پوائنٹ نہیں ملا۔",

  progressNextRank: "اگلے رتبے تک پیش رفت",
  ofPointsTo: (points: number, threshold: number, title: ReactNode): ReactNode => (
    <>
      {title} تک {num(threshold)} میں سے {num(points)} پوائنٹ
    </>
  ),
  highestRank: (points: number) => `سب سے اونچا رتبہ۔ ${num(points)} پوائنٹ۔`,
  howRanksWork: "رتبے کیسے ملتے ہیں",
  newRank: "نیا رتبہ: ",
  rankAdded: (n: number) => `اس غوطے سے رتبے کے ${num(n)} پوائنٹ بڑھے۔`,
  rankAddedNone: "اس غوطے سے رتبے کے پوائنٹ نہیں بڑھے۔",
  practiceHalf: (cap: number) => `مشقی غوطوں کے آدھے پوائنٹ گنے جاتے ہیں، دن میں زیادہ سے زیادہ ${cap}۔`,
  practiceUsedUp: (cap: number) => `آج کی مشق کی حد ${cap} پوری ہو گئی؛ کل کا غوطہ پورا گنا جائے گا۔`,
  rankStart: "آغاز",
  rankRules: (cap: number): ReactNode => (
    <>
      ہر مکمل غوطہ رتبے کے پوائنٹ بڑھاتا ہے۔ آج کے غوطے کے پورے پوائنٹ گنے جاتے ہیں؛ مشقی غوطے کے آدھے، اور مشق سے دن میں زیادہ سے زیادہ {cap} پوائنٹ بڑھ
      سکتے ہیں۔ ہر اگلا رتبہ پچھلے سے کہیں زیادہ وقت لیتا ہے: «شیخ الاسلام» تک پہنچنے میں روزانہ غوطوں کے کئی مہینے لگتے ہیں۔
    </>
  ),
  rankThreeThings:
    "یہی چھ لقب تین الگ چیزوں کے نام ہیں۔ جواب کا درجہ بتاتا ہے کہ وہ جواب کتنا کم مشہور ہے۔ غوطے کا رتبہ اس غوطے کے کل پوائنٹ سے بنتا ہے۔ اور یہاں آپ کا اپنا رتبہ ہر مکمل غوطے کے ساتھ بڑھتا ہے۔ صرف ایک نایاب جواب سے آپ کا رتبہ نہیں بدلتا۔",
  rankDisclaimer: "یہ کھیل کے دل لگی والے لقب ہیں، دینی سند نہیں۔ ان تک پہنچنے سے کوئی عالم، مفتی یا کسی بات میں سند نہیں بن جاتا۔",

  rule1: (q: number) =>
    `آپ کشتی پر سوار ہو کر شروع کرتے ہیں۔ ہر غوطے میں ${questions(q)} ہیں اور ہر ایک کے کئی درست جواب: پڑھنے کے لیے 3 سیکنڈ، پھر ایک جواب لکھنے کے لیے 25 سیکنڈ کی سانس۔ آپ سوال چھوڑ بھی سکتے ہیں۔`,
  rule2: (
    <>
      اردو، عربی یا انگریزی، کسی میں بھی لکھیں: <span lang="ur">عثمان</span> اور <em lang="en">Uthman</em> دونوں چلتے ہیں، اور املا کی چھوٹی غلطیاں معاف ہیں۔
    </>
  ),
  rule3: (max: number) =>
    `درست جواب کا درجہ اس سے طے ہوتا ہے کہ وہ کتنا کم مشہور ہے، اور درجے سے پوائنٹ اور گہرائی: ایک پوائنٹ پر 10 میٹر، ایک غوطے میں زیادہ سے زیادہ ${max} پوائنٹ۔`,
  rule4: (tries: number) =>
    `غلط جواب پر وجہ بتائی جاتی ہے اور جب تک سانس باقی ہے آپ دوبارہ کوشش کر سکتے ہیں۔ جو جواب ہماری فہرست میں نہ ہو اسے جواب جانچنے والا پروگرام جانچتا ہے (اگر سائٹ پر موجود ہو)؛ جانچ کے دوران آپ کی سانس رکی رہتی ہے، اور جب آپ پڑھ رہے ہوں کہ جواب کیوں قبول نہیں ہوا تب بھی چند سیکنڈ (جب تک آپ دوبارہ لکھنا شروع نہ کریں)۔ اگر جانچ نہ ہو سکے تو جواب کسی شخص کی نظرثانی کے لیے رکھا جاتا ہے اور غلط نہیں گنا جاتا۔ ہر سوال پر قبول نہ ہونے والے ${tries} جوابوں کی گنجائش ہے، غلط ہوں یا جانچے گئے؛ آخری پر سوال ختم ہو جاتا ہے۔ اگر جواب لکھا ہو مگر بھیجا نہ ہو اور سانس ختم ہو جائے تو اسے ایسے ہی جانچا جاتا ہے جیسے آپ نے بھیج دیا ہو۔ سوال کے دوران واپس کا بٹن دبانے پر جانے سے پہلے پوچھا جاتا ہے۔`,
  rule5: "آپ کے کل پوائنٹ طے کرتے ہیں کہ آپ کتنا گہرا جائیں گے اور کون سا موتی لائیں گے۔ آپ کا علمی رتبہ پوائنٹ لانے والے جوابات کا اوسط درجہ ہے۔",
  helpNote: (q: number, count: number) =>
    `آج کے غوطے میں سب کے لیے وہی ${questions(q)} ہیں اور اسے ایک ہی بار کھیلا جا سکتا ہے؛ نیا غوطہ آدھی رات کو کھلتا ہے۔ مشقی غوطے جتنے چاہیں لگائیں، ان میں تمام ${count} سوالات میں سے سوال آتے ہیں۔`,

  about1: (count: number) =>
    `تمام ${count} سوالات ابھی مسودے ہیں۔ ہر قبول ہونے والے جواب کا حوالہ موجود ہے (آیت، حدیث نمبر، کتاب یا تاریخ)، اور جب تک مستند علما نظرثانی نہ کر لیں کسی کو بھی حتمی نہ سمجھیں۔`,
  about2: (checker: "none" | "search" | "noSearch") =>
    `کوئی فہرست ہر درست جواب نہیں سمیٹ سکتی۔ جب آپ ایسا جواب دیں جو ہمارے پاس نہیں تو ${
      checker === "noSearch"
        ? "ایک خودکار پروگرام (اے آئی) اپنے علم سے اس کا فیصلہ کرتا ہے۔ وہ جواب کو تب ہی قبول کرتا ہے جب اسے یقین ہو، اور اس کا فیصلہ برقرار رہتا ہے؛ صرف وہ جواب کسی شخص کے پاس جاتا ہے جس کا وہ فیصلہ نہ کر سکے۔"
        : checker === "search"
          ? "ایک خودکار پروگرام (اے آئی جو انٹرنیٹ پر تلاش کرتا ہے) معتبر حوالے ڈھونڈ کر فیصلہ کرتا ہے۔ اس کے فیصلوں پر یہی لکھا ہوتا ہے اور وہ برقرار رہتے ہیں؛ صرف وہ جواب کسی شخص کے پاس جاتا ہے جس کا وہ فیصلہ نہ کر سکے۔"
          : "اسے کسی شخص کی نظرثانی کے لیے رکھا جاتا ہے۔ جن سائٹوں پر جواب جانچنے والا پروگرام ہے وہاں پہلے ایک اے آئی حوالے تلاش کر کے عارضی فیصلہ کرتا ہے۔"
    } فہرست میں نہ ہونے کی وجہ سے کسی جواب کو کبھی غلط نہیں کہا جاتا۔`,
  about3:
    "ہر جواب کتنا کم مشہور ہے، یہ اسے شامل کرتے وقت ایک بار طے ہوا اور کبھی نہیں بدلتا: ایک ہی جواب کے ہمیشہ اتنے ہی پوائنٹ ہیں، چاہے کوئی بھی دے اور کتنی بار دے۔ جو جواب بعد میں پروگرام یا کسی شخص نے قبول کیا اس کا درجہ بھی قبول ہوتے وقت ایک بار طے ہوتا ہے۔",
  about4:
    "عامی، طالبِ علم، عالم، مفتی، مفتیِ اعظم اور شیخ الاسلام کھیل کے نام ہیں جو بتاتے ہیں کہ جواب کتنا کم مشہور ہے اور آپ کہاں تک پہنچے۔ یہ دینی یا علمی سند نہیں ہیں۔",
  about5:
    "یہ موتی خلیج کی موتیوں کی تجارت کی اصلی قسمیں ہیں، سوائے دُرّۃ العلم کے، جو اس کھیل کے لیے بنایا گیا افسانوی موتی ہے۔ نایاب جواب والا انداز روزانہ کے لفظی غوطے والے کھیلوں سے متاثر ہے؛ تصویریں، سوالات اور کوڈ یہاں کے اپنے ہیں۔",
  about6:
    "سوالات اور جوابات اصل میں انگریزی اور عربی میں لکھے گئے ہیں۔ اردو ان کا ترجمہ ہے، جس پر اردو جاننے والے علما کی نظرثانی باقی ہے؛ درست جواب، درجے اور پوائنٹ ہر زبان میں ایک جیسے ہیں۔ حوالوں میں کتابوں اور ویب سائٹوں کے نام انگریزی میں ہیں تاکہ آپ انہیں ڈھونڈ سکیں۔",

  replayNumber: (n: number) => `غوطہ نمبر ${n} دوبارہ`,
  everyoneOnDive: (n: number) => `غوطہ نمبر ${n} میں سب لوگ`,
  crowdAria: (points: number, dive: number) => `غوطہ نمبر ${dive} میں سب کے مقابلے میں آپ کے ${points} پوائنٹ`,
  crowdPlace: (place: number, of: number, isToday: boolean, dive: number) =>
    `${isToday ? "آج کے" : `غوطہ نمبر ${dive} کے`} ${num(of)} غوطہ خوروں میں آپ کا نمبر ${num(place)} ہے۔`,
  crowdNotDeeper: (isToday: boolean, dive: number) => `ابھی ${isToday ? "آج کے" : `غوطہ نمبر ${dive} کے`} دوسرے غوطہ خوروں سے گہرا نہیں۔`,
  crowdDeeper: (percent: number, isToday: boolean, dive: number) => `${isToday ? "آج کے" : `غوطہ نمبر ${dive} کے`} ${percent}% غوطہ خوروں سے گہرا۔`,
  crowdFromReal: (plays: number) => `${num(plays)} مکمل غوطوں کی بنیاد پر۔`,
  crowdEstimated: (min: number, plays: number) => `${min} غوطہ خوروں کے مکمل کرنے تک اس غوطے کے سوالات سے اندازہ${plays > 0 ? ` (اب تک ${plays})` : ""}۔`,
  streakSaved: (dive: number, n: number) => `(غوطہ نمبر ${dive} کے لیے رعایت استعمال ہوئی: ${n} میں سے ایک چھوٹا ہوا دن معاف ہے)`,
  pastDives: "پچھلے غوطے",
  pastDivesText: "اب تک کے تمام روزانہ غوطے۔ دوبارہ کھیلنا مشقی غوطہ ہے: اس سے آپ کے لگاتار دن نہیں بدلتے۔",
  replayBest: (n: number) => `دوبارہ میں بہترین ${n}`,
  notPlayed: "نہیں کھیلا",
  showAll: (n: number) => `تمام ${n} دکھائیں`,
  diveCouldNotLoad: (n: number) => `غوطہ نمبر ${n} نہیں کھل سکا۔ اپنا انٹرنیٹ دیکھیں اور دوبارہ کوشش کریں۔`,
  finishCurrentFirst: "پہلے جاری غوطہ مکمل کریں۔",
  subject: "مضمون",
  everySubject: "ہر مضمون (سات الگ الگ)",
  dailyUnderway: "آج کا غوطہ جاری ہے",
  practiceUnderway: "آپ کا مشقی غوطہ جاری ہے",
  breathStillRunning: (s: number) => `آپ کی سانس چل رہی ہے: ${s} سیکنڈ باقی۔`,
  breathIsPaused: "آپ کی سانس رکی ہوئی ہے۔",
  backToTheDive: "غوطے پر واپس",
  leaveIt: "چھوڑ دیں",
  leaveAskTitle: "غوطہ چھوڑ دیں؟",
  leaveAskDaily: "آپ کے فیصلے تک سانس رکی ہوئی ہے اور سوال چھپا ہوا ہے۔ جانے پر یہ سوال چھوٹ جائے گا؛ اگلے سوال سے آپ آج ہی بعد میں جاری رکھ سکتے ہیں۔",
  leaveAskPractice: "آپ کے فیصلے تک سانس رکی ہوئی ہے اور سوال چھپا ہوا ہے۔ جانے پر یہ مشقی غوطہ ختم ہو جائے گا۔",
  stayAndDive: "رہیں اور غوطہ لگائیں",
  skipAndLeave: "چھوڑ کر جائیں",
  leaveTheDive: "غوطہ چھوڑیں",

  challengeTitle: "ایک دوست نے آپ کو چیلنج کیا ہے",
  challengeText: (n: number, points: number | null) =>
    `مشقی غوطے میں وہی ${questions(n)} حل کریں${points !== null ? ` اور ان کے ${points} پوائنٹ سے آگے نکلنے کی کوشش کریں` : ""}۔`,
  takeChallenge: "چیلنج قبول کریں",
  notNow: "ابھی نہیں",
  linkCopied: "لنک کاپی ہو گیا",
  copyChallengeLink: "چیلنج کا لنک کاپی کریں",
  challengeLinkAria: "چیلنج کا لنک، کاپی کے لیے تیار",
  challengeScored: (points: number) => `دوست کا چیلنج: آپ کے ${points} پوائنٹ ہوئے۔`,
  challengerScored: (points: number) => `چیلنج کرنے والے کے ${points} پوائنٹ تھے۔`,
  youWentDeeper: "آپ زیادہ گہرا گئے۔",
  theyWentDeeper: "اس بار وہ زیادہ گہرا گئے۔",
  aTie: "بالکل برابر۔",

  diveWithFriends: "دوستوں کے ساتھ غوطہ",
  friendsIntro: "روزانہ کے غوطے میں دوستوں یا گھر والوں سے مقابلہ کریں: نجی گروپ بنا کر اس کا لنک بھیجیں، یا کوڈ سے کسی گروپ میں شامل ہوں۔",
  makeAGroup: "گروپ بنائیں",
  joinWithCode: "کوڈ سے شامل ہوں",
  groupName: "گروپ کا نام",
  groupNamePlaceholder: "خاندان، جماعت، مسجد…",
  inviteCodeOrLink: "دعوت کا کوڈ یا لنک",
  yourNickname: "گروپ میں آپ کا نام",
  makeTheGroup: "گروپ بنائیں",
  join: "شامل ہوں",
  cancel: "منسوخ کریں",
  friendsNote: "صرف روزانہ کے غوطے گنے جاتے ہیں۔ آپ کا نام اور روز کے پوائنٹ گروپ کا کوڈ رکھنے والے سب لوگ دیکھتے ہیں؛ گروپ چھوڑنے پر وہ حذف ہو جاتے ہیں۔",
  yourGroupsOn: (n: number) => `غوطہ نمبر ${n} میں آپ کے گروپ`,
  weeksBest: (names: ReactNode, week: number): ReactNode => (
    <>
      اس ہفتے کا بہترین غوطہ خور: {names}، پیر سے اب تک {week} پوائنٹ
    </>
  ),
  boardYou: "(آپ)",
  notYet: "ابھی نہیں",
  weekSinceMonday: "پیر سے اب تک کے روزانہ غوطے",
  weekPoints: (n: number) => `ہفتہ ${n}`,
  groupCode: (code: string) => `کوڈ ${code}`,
  loadingBoard: "آج کا بورڈ کھل رہا ہے…",
  copyInviteLink: "دعوت کا لنک کاپی کریں",
  leaveGroupConfirm: (name: string) => `${name} چھوڑ دیں؟ اس میں آپ کا نام اور پوائنٹ حذف ہو جائیں گے۔`,
  leave: "چھوڑیں",
  groupErrors: {
    offline: "سرور سے رابطہ نہیں ہو سکا۔ اپنا انٹرنیٹ دیکھیں اور دوبارہ کوشش کریں۔",
    bad_request: "گروپ کا نام اور آپ کا نام دونوں چاہییں۔",
    too_many_groups: "آج یہاں سے بہت زیادہ گروپ بن چکے ہیں۔",
    too_many_joins: "اس گھنٹے میں آپ یہاں سے بہت زیادہ گروپوں میں شامل ہو چکے ہیں۔",
    no_group: "اس کوڈ کا کوئی گروپ نہیں ہے۔",
    group_full: "یہ گروپ بھر چکا ہے۔",
    nickname_taken: "اس گروپ میں کسی کا یہی نام پہلے سے ہے۔",
    other: "یہ نہیں ہو سکا۔ بعد میں کوشش کریں۔",
  },

  privacy: "رازداری",
  privacyIntro:
    "کوئی اکاؤنٹ نہیں، کوئی اشتہار نہیں اور کوئی نگرانی نہیں۔ آپ کے غوطے، آپ سے پوچھے گئے سوالات، لگاتار دن، رتبہ اور سیٹنگز صرف اسی براؤزر میں محفوظ ہیں۔ سیٹنگز میں بیک اپ ہے جسے آپ ڈاؤن لوڈ کر سکتے ہیں، اور ایک بٹن جو آپ کے غوطے، پوچھے گئے سوالات کی فہرست، لگاتار دن اور رتبہ حذف کر دیتا ہے۔ آپ کی سیٹنگز، دوستوں کے گروپ، اور حلقے میں آپ کا نام اور کلید تب تک رہتے ہیں جب تک آپ اپنے براؤزر سے اس سائٹ کا ڈیٹا صاف نہ کریں۔",
  privacyKept:
    "جب آپ ایسا جواب دیں جو سوال کی فہرست میں نہ ہو تو یہ سائٹ آپ کا لکھا ہوا جواب اور یہ کہ وہ کس سوال کا تھا محفوظ رکھتی ہے، تاکہ اسے جانچ کر سب کے لیے شامل کیا جا سکے۔ یہ آپ سے نہیں جوڑا جاتا: اس کے ساتھ کوئی نام، اکاؤنٹ یا پتا نہیں رکھا جاتا۔",
  privacyChecker: (service: string | null, searches: boolean, gemini: boolean) =>
    `ایسے جواب کی جانچ کے لیے سائٹ سوال اور آپ کا جواب، اور آپ کے بارے میں کچھ نہیں، ایک اے آئی سروس (${service || "ایک اے آئی کمپنی"}) کو بھیجتی ہے${searches ? "، جو انٹرنیٹ پر حوالے تلاش کرتی ہے" : ""}۔${gemini ? " Google بھیجی گئی چیزیں رکھ سکتا ہے اور اپنی مصنوعات بہتر بنانے کے لیے استعمال کر سکتا ہے، اس لیے جواب میں کوئی ذاتی بات نہ لکھیں۔" : ""}`,
  privacyBackup: (service: string) => `اگر وہ سروس مصروف ہو تو یہی چیزیں اس کی جگہ کسی دوسری اے آئی سروس (${service}) کو بھیجی جاتی ہیں۔`,
  privacyAbuse:
    "غلط استعمال روکنے کے لیے سائٹ گنتی ہے کہ ہر نیٹ ورک پتے سے کتنا کچھ آ رہا ہے: ایک گھنٹے میں جوابات، خرابی کی اطلاعات، نئے حلقے اور گروپوں میں شمولیت، اور ایک دن میں آمد، پوائنٹ اور نئے گروپ۔ اس کے لیے پتے کی بگاڑی ہوئی شکل استعمال ہوتی ہے جو روز بدلتی ہے، اور اصل پتا کبھی محفوظ نہیں کیا جاتا۔ ہر گنتی اپنے گھنٹے یا دن کے ختم ہونے کے تقریباً ایک گھنٹے کے اندر حذف ہو جاتی ہے۔",
  privacyStrings:
    "حلقے کے کھیل میں سائٹ آپ کا دیا ہوا نام، آپ کے جوابات اور پوائنٹ کھیل چلنے تک رکھتی ہے؛ ہر سوال ختم ہونے پر حلقے کے سب لوگ آپ کے جوابات دیکھتے ہیں۔ آپ کی ڈیوائس ایک بے ترتیب کلید رکھتی ہے تاکہ آپ دوبارہ شامل ہو سکیں۔ سب کے جانے کے ایک گھنٹے بعد حلقہ ختم ہو جاتا ہے۔ جو جواب ہماری فہرست میں نہ ہوں انہیں باقی جوابات کی طرح جانچا اور رکھا جاتا ہے۔",
  privacyGroups:
    "اگر آپ دوستوں کے ساتھ غوطہ لگانے کے لیے گروپ بنائیں یا کسی میں شامل ہوں تو سائٹ گروپ کا نام، آپ کا چنا ہوا نام اور آپ کے روزانہ کے کل پوائنٹ (غوطہ نمبر اور پوائنٹ، آخری 60 غوطوں کے) رکھتی ہے۔ گروپ کا کوڈ رکھنے والے سب لوگ انہیں دیکھ سکتے ہیں۔ آپ کی ڈیوائس ایک نجی کلید رکھتی ہے جو ثابت کرتی ہے کہ آپ گروپ میں ہیں؛ سائٹ اس کی صرف بگاڑی ہوئی شکل رکھتی ہے۔ گروپ چھوڑنے پر آپ کا نام اور پوائنٹ اس سے حذف ہو جاتے ہیں، اور جس گروپ میں کوئی نہ رہے وہ حذف ہو جاتا ہے۔",
  privacyTally:
    "جب آپ روزانہ کا غوطہ مکمل کریں تو اس کا نمبر اور آپ کے کل پوائنٹ (مثلاً «غوطہ نمبر 3، 145 پوائنٹ») ایک بے نام گنتی میں شامل ہوتے ہیں، تاکہ کھیل بتا سکے کہ آپ سب کے مقابلے میں کتنا گہرا گئے۔ آسان موڈ کے غوطے پر نشان ہوتا ہے اور وہ الگ گنا جاتا ہے۔ اس کے ساتھ اور کچھ نہیں بھیجا جاتا۔",
  privacyVisits:
    "یہ جاننے کے لیے کہ کتنے لوگ کھیلتے ہیں اور کیا وہ واپس آتے ہیں، آپ کا براؤزر دن میں ایک بار سائٹ کو بتاتا ہے کہ کھیل کھولا گیا، اور ایک بار کہ آپ نے کھیلا: کتنے الگ دنوں میں، اور پہلی اور آخری بار کتنے دن پہلے (مثلاً «ایک غوطہ، تیسرا دن، پہلی بار 5 دن پہلے»)۔ وہ یہ بھی بتاتا ہے کہ آپ نے روزانہ کا غوطہ کب شروع کیا اور کب مکمل کیا۔ یہ تاریخیں یہی براؤزر اپنے پاس رکھتا ہے، اور سائٹ کھیل کو بہتر بنانے کے لیے صرف ان اعداد کو جمع کرتی ہے۔ آپ کو کوئی کھلاڑی نمبر نہیں دیا جاتا، اور ان کے ساتھ ایسی کوئی چیز نہیں بھیجی جاتی جس سے آپ یا آپ کی ڈیوائس پہچانی جائے، البتہ جیسا اوپر بتایا گیا، نیٹ ورک پتے کی بگاڑی ہوئی شکل غلط استعمال کو محدود کرتی ہے۔ جن براؤزروں میں عالمی رازداری کا سگنل (Global Privacy Control) آن ہو انہیں نہیں گنا جاتا، اور آپ اسے یہاں سے بند کر سکتے ہیں:",
  countMe: "میرا آنا گنیں",
  countMeHint: "بند ہو تو یہ براؤزر ان میں سے کوئی گنتی نہیں بھیجتا اور جو اپنے پاس رکھی تھی وہ مٹا دیتا ہے۔ کھیل ویسے ہی چلتا ہے۔",
  privacyErrors:
    "اگر کھیل میں کوئی خرابی آئے تو وہ خرابی کا پیغام اور وہ صفحہ جہاں یہ ہوئی (آپ کا لکھا ہوا کبھی نہیں) سائٹ کے ریکارڈ میں بھیج سکتا ہے، جو چند دن رکھا جاتا ہے۔ سائٹ Cloudflare پر چلتی ہے، جو ہر ویب ہوسٹ کی طرح درخواستیں سنبھالتا ہے۔",
  privacyContact: (link: ReactNode): ReactNode => (
    <>
      کوئی سوال ہے، یا اپنا لکھا ہوا کوئی جواب ہٹوانا چاہتے ہیں؟ {link} پر لکھیں اور بتائیں کہ کون سا سوال تھا اور آپ نے کیا لکھا تھا۔
    </>
  ),
  privacyOffline: "کھیل کی اس کاپی کا کوئی سرور نہیں: آپ جو لکھتے ہیں وہ اس براؤزر سے باہر نہیں جاتا۔ جو جواب فہرست میں نہ ہوں وہ یہیں نظرثانی کے انتظار میں رہتے ہیں۔",
  privacyChallenge: "چیلنج کے لنک میں صرف سوالات اور آپ کے پوائنٹ ہوتے ہیں۔ آپ جسے بھیجیں وہ یہی دیکھتا ہے، اور کچھ نہیں۔",
  privacyEnglishPrevails: "یہ ترجمہ ہے؛ اس صفحے کا انگریزی متن ہی معتبر ہے۔",

  titles: {
    layman: "عامی",
    talib: "طالبِ علم",
    alim: "عالم",
    mufti: "مفتی",
    muftiAmm: "مفتیِ اعظم",
    shaykhAlIslam: "شیخ الاسلام",
  },
  gradeDescriptions: {
    layman: "ایسا جواب جو تقریباً ہر کوئی دے سکتا ہے",
    talib: "مشہور جواب",
    alim: "اچھا جواب جس کے لیے کچھ علم چاہیے",
    mufti: "کم سنا جانے والا جواب",
    muftiAmm: "نایاب جواب",
    shaykhAlIslam: "انتہائی نایاب جواب",
  },
  stageLines: {
    shallows: "ریت اور سمندری گھاس پر دھوپ سے روشن پانی۔ ہر غوطہ خور یہیں سے شروع کرتا ہے۔",
    banks: "خلیج کے غوطہ خور سیپیوں کے ان ٹھکانوں کو «ہیرات» کہتے تھے۔ اچھے موتی یہیں سے ملنے لگتے ہیں۔",
    reefs: "مونگے کی چٹانیں اور کچھوے: وہ جواب جو کم لوگ سوچتے ہیں۔",
    deep: "نیلا پانی جس کی تہ نظر نہیں آتی۔ یہاں سے صرف کم مشہور جواب آگے لے جاتے ہیں۔",
    darkness: "﴿ظُلُمَاتٌ بَعْضُهَا فَوْقَ بَعْضٍ﴾ یعنی «اندھیرے، ایک کے اوپر ایک» (سورۂ نور 24:40)۔ یہاں تک صرف نایاب جواب پہنچتے ہیں۔",
    shoreless: "ایسا سمندر جس کا کنارہ نظر نہیں آتا۔ بہت کم غوطہ خور یہاں تک آتے ہیں۔",
  },
  pearlRarity: {
    empty: "کوئی موتی نہیں",
    majhulah: "عام",
    badlah: "کم ملنے والا",
    qulwah: "نایاب",
    jiwan: "بہت نایاب",
    danah: "غیر معمولی",
    durrah: "افسانوی",
  },
  pearlDescriptions: {
    empty: "بہت سی سیپیوں میں موتی ہوتا ہی نہیں، اور کبھی پورا عملہ دن بھر میں ایک بھی نہ لاتا۔",
    majhulah: "«نامعلوم»: بڑا اور بے ڈول موتی۔ تاجر کہتے تھے کہ کبھی اس کی سطح کے نیچے ایک عمدہ موتی چھپا ہوتا ہے۔",
    badlah: "اچھا موتی جو پوری طرح گول نہیں۔ خلیج کے تاجر اسے معیار میں پانچویں نمبر پر رکھتے تھے۔",
    qulwah: "پوری طرح گول نہیں، مگر خلیج کے موتیوں کی اچھی قسموں میں گنا جاتا تھا۔",
    jiwan: "گلابی جھلک والا سفید، بالکل گول اور صاف چمک والا: وہ موتی جسے تاجر مثالی سمجھتے تھے۔",
    danah: "بڑا، گول اور ہموار: پرانی درجہ بندی میں سب سے اوپر۔ کامل دانہ ہموار سطح پر لڑھکتا ہی رہتا ہے۔",
    durrah: "علم کا موتی: اس کھیل کے لیے بنایا گیا افسانوی موتی۔ موتیوں کی اصل تجارت میں اس نام کا کوئی موتی نہیں۔",
  },

  achievements: {
    "full-catch": (n: number) => ["پوری کامیابی", `تمام ${n} جوابات درست تھے۔`],
    "no-easy-answers": () => ["کوئی آسان جواب نہیں", "ہر درست جواب «عالم» یا اس سے اوپر کے درجے کا تھا۔"],
    "three-rare": (n: number) => ["گہرا علم", `${n} جوابات «مفتی» یا اس سے اوپر کے درجے کے۔`],
    "two-shaykh": (n: number) => ["پھر گہرائیوں میں", `ایک غوطے میں «شیخ الاسلام» کے ${n} جوابات۔`],
    "one-shaykh": () => ["شیخ الاسلام کا جواب", "ایسا جواب جو تقریباً کوئی نہیں دیتا۔"],
    archive: (n: number) => ["فہرست سے آگے", `${n} درست ${n === 1 ? "جواب" : "جوابات"} اصل فہرست میں نہیں تھے۔`],
    deepest: (n: number) => ["اب تک کا سب سے گہرا غوطہ", `اس ڈیوائس پر آپ کے پچھلے ${dives(n)} سے گہرا۔`],
    legendary: () => ["افسانوی موتی", "آپ بحرِ بے کنار تک پہنچے اور دُرّۃ العلم لائے۔"],
  },
};
