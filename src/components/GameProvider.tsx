"use client";

import { LanguageContext } from "@/i18n/context";
import { DIVE_INTRO_MS } from "@/config/rules";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { parseChallenge, type Challenge } from "@/lib/challenge";
import { dailyQuestions, EASY_QUESTIONS, todayFromDevice } from "@/lib/daily";
import { countDay, countDive, forgetCounts } from "@/lib/dayCount";
import { dailyDiveId } from "@/lib/easy";
import { QUESTIONS_PER_GAME } from "@/lib/scoring";
import {
  answerKey,
  answersToQueue,
  endsAfterReload,
  gameReducer,
  isDiving,
  initialGameState,
  reloadCredit,
  timeLeft,
  totalPoints,
  type DiveMode,
  type GameState,
  type RoundResult,
} from "@/lib/game";
import { creditDive, EMPTY_PROGRESS, type Progress } from "@/lib/progression";
import { getQuestion, pickGameQuestions, QUESTIONS, type CategoryId, type Question } from "@/lib/questions";
import { apiHealth, checkAnswerRemotely, fetchPastDive, fetchToday, installErrorReporting, loadArchive, sendQueuedAnswers, type Health } from "@/lib/remote";
import { setSoundEnabled, sounds } from "@/lib/sound";
import { loadUrdu, withUrdu } from "@/lib/urdu";
import {
  clearHistory,
  DEFAULT_SETTINGS,
  loadAskedQuestionIds,
  loadDailyProgress,
  loadHistory,
  loadRankProgress,
  loadSettings,
  markQuestionAsked,
  queueForReview,
  recordDive,
  saveDailyProgress,
  saveRankProgress,
  saveSettings,
  type DailyProgress,
  type DiveRecord,
  type Settings,
} from "@/lib/storage";
import { setToday, useToday } from "./clock";

// ── Saved data as external stores (read only in the browser) ──
function localStore<T>(load: () => T, serverValue: T) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot(): T {
      if (cache === undefined) cache = load();
      return cache;
    },
    getServerSnapshot(): T {
      return serverValue;
    },
    set(value: T) {
      cache = value;
      listeners.forEach((l) => l());
    },
  };
}

const NO_DIVES: DiveRecord[] = [];
const noSubscribe = () => () => {};
const historyStore = localStore(loadHistory, NO_DIVES);
const settingsStore = localStore(loadSettings, DEFAULT_SETTINGS);
const rankStore = localStore(loadRankProgress, EMPTY_PROGRESS);

/** What the latest finished dive added to the player's career progress. */
export interface RankCredit {
  diveId: string;
  gained: number;
  before: number;
  after: number;
  mode: DiveMode;
}
const creditStore = localStore<RankCredit | null>(() => null, null);

/** What the challenger scored, for practice dives started from a challenge link (this visit only). */
const challengeScores = new Map<string, number | null>();

/** Questions that can be asked in a challenge (retired ones cannot). */
const ASKABLE = new Set(QUESTIONS.map((q) => q.id));

/** How a practice dive is chosen: from every category, from one, or from a friend's challenge. */
export interface PracticeOptions {
  category?: CategoryId;
  challenge?: Challenge;
  /** Replay a past daily dive from the archive: its number and questions. */
  replay?: { dive: number; questionIds: string[] };
}

/** A finished dive with its questions, ready for the results screen. */
export interface ShownDive {
  id: string;
  mode: DiveMode;
  diveNumber: number | null;
  /** A practice dive replaying this past daily dive. */
  replayOf?: number | null;
  at: number;
  questions: Question[];
  results: RoundResult[];
  /** An easy-mode dive: compared with easy dives only, and not posted to friends' boards. */
  easy?: boolean;
}

export function diveId(dive: Pick<GameState, "mode" | "diveNumber" | "startedAt" | "easy">): string {
  return dive.mode === "daily" && dive.diveNumber !== null ? dailyDiveId(dive.diveNumber, !!dive.easy) : `practice-${dive.startedAt}`;
}

function shownFromRecord(record: DiveRecord | undefined): ShownDive | null {
  if (!record?.rounds?.length) return null;
  const questions = record.rounds.map((r) => getQuestion(r.questionId));
  if (questions.some((q) => !q)) return null;
  return {
    id: record.id,
    mode: record.mode,
    diveNumber: record.diveNumber,
    replayOf: record.replayOf ?? null,
    at: record.at,
    questions: questions as Question[],
    results: record.rounds,
    easy: record.easy ?? false,
  };
}

/** A practice dive older than this is not resumed after a reload. */
const PRACTICE_RESUME_MS = 6 * 3_600_000;

/**
 * Rebuilds an unfinished dive from storage: today's daily dive, or a practice dive started in
 * the last few hours, if it is still consistent. The breath kept running while the page was away.
 */
function restoredState(progress: DailyProgress | null, today: number, now: number): GameState | null {
  if (!progress) return null;
  const practice = progress.mode === "practice";
  if (practice ? now - progress.startedAt > PRACTICE_RESUME_MS : progress.diveNumber !== today) return null;
  const questions = progress.questionIds.map((id) => getQuestion(id));
  if (questions.length === 0 || questions.some((q) => !q)) return null;
  const answered = progress.results.length;
  const consistent = progress.phase === "reveal" ? answered === progress.round + 1 : answered === progress.round;
  if (!consistent || progress.round >= questions.length) return null;
  // The time the reload took is given back to a running breath, up to RELOAD_GRACE_MS a question.
  const used = progress.graceRound === progress.round ? (progress.graceUsedMs ?? 0) : 0;
  const credit = reloadCredit(progress, used, now);
  return {
    ...initialGameState,
    phase: progress.phase,
    questions: questions as Question[],
    round: progress.round,
    phaseEndsAt: endsAfterReload(progress, used, now),
    reloadGrace: { round: progress.round, usedMs: used + credit },
    now,
    startedAt: progress.startedAt,
    results: progress.results,
    mode: practice ? "practice" : "daily",
    diveNumber: practice ? null : progress.diveNumber,
    replayOf: practice ? (progress.replayOf ?? null) : null,
    unlistedTries: progress.unlistedTries ?? 0,
    easy: progress.easy ?? false,
    pendingInput: progress.pendingInput ?? null,
    notice: progress.pendingInput ? { input: progress.pendingInput, reason: null } : null,
  };
}

interface GameContextValue {
  state: GameState;
  /** Every dive remembered on this device, oldest first. */
  history: DiveRecord[];
  settings: Settings;
  /** True once the saved settings have been read in this browser (false during server rendering). */
  settingsLoaded: boolean;
  /** Progress towards the career ranks. */
  rankProgress: Progress;
  /** What the latest finished dive added to it (this session only). */
  lastCredit: RankCredit | null;
  /** Today's daily dive number (0 until the page knows the date). */
  today: number;
  /** Today's finished daily dive, if played. */
  todayDaily: DiveRecord | null;
  dailyInProgress: boolean;
  /** The dive the results screen shows. */
  shownDive: ShownDive | null;
  /** The site's API, once known (null: none, so answers wait for review on this device). */
  api: Health | null;
  /** The questions have their Urdu (fetched only when the player has chosen Urdu). */
  urduReady: boolean;
  startDaily: () => boolean;
  startPractice: (options?: PracticeOptions) => void;
  /** Replays a past daily dive (the archive): asks the server for its questions. False if it can't. */
  startReplay: (dive: number) => Promise<boolean>;
  /** A challenge from the address the page was opened with, waiting to be accepted. */
  pendingChallenge: Challenge | null;
  acceptChallenge: () => void;
  dismissChallenge: () => void;
  /** What the challenger scored, when the shown dive was started from a challenge (undefined otherwise). */
  shownChallengeScore: number | null | undefined;
  submitAnswer: (input: string) => void;
  /** "Did you mean …?": yes (the suggested answer counts) or no (the answer goes on as typed). */
  acceptSuggestion: () => void;
  declineSuggestion: () => void;
  keepPending: () => void;
  /** The answer box changed: kept so an unsent answer is checked when breath runs out, and a held breath runs on. */
  typeAnswer: (input: string) => void;
  /** "Leave the dive?" is showing: the breath pauses (and the question is hidden) until resumed. */
  pauseBreath: () => void;
  resumeBreath: () => void;
  skipQuestion: () => void;
  nextQuestion: () => void;
  leaveDive: () => void;
  showDive: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  forgetHistory: () => void;
  /** Re-reads everything saved (after importing a backup). */
  reloadSaved: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

const TICK_MS = 100;
/** How long after a failed try the site's API is asked for again. */
const HEALTH_RETRY_MS = 15_000;

/** The website takes the day from its server only; the offline copy and local development may use the device clock. */
const SERVER_DAY = process.env.GHAWWAS_BUILD === "site";

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const history = useSyncExternalStore(historyStore.subscribe, historyStore.getSnapshot, historyStore.getServerSnapshot);
  const settings = useSyncExternalStore(settingsStore.subscribe, settingsStore.getSnapshot, settingsStore.getServerSnapshot);
  const settingsLoaded = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false
  );
  const rankProgress = useSyncExternalStore(rankStore.subscribe, rankStore.getSnapshot, rankStore.getServerSnapshot);
  const lastCredit = useSyncExternalStore(creditStore.subscribe, creditStore.getSnapshot, creditStore.getServerSnapshot);
  const todayInfo = useToday();
  const today = todayInfo.dive;
  const [selectedDiveId, setSelectedDiveId] = useState<string | null>(null);
  const [api, setApi] = useState<Health | null>(null);

  // Is there an API (answer checker, database)? The website has one, so there it asks until it
  // answers (a slow first try would otherwise leave the whole visit without it); send answers
  // saved while offline.
  useEffect(() => {
    let live = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const ask = () =>
      apiHealth().then((health) => {
        if (!live) return;
        clearTimeout(retry);
        if (!health) {
          if (SERVER_DAY) retry = setTimeout(ask, HEALTH_RETRY_MS);
          return;
        }
        setApi(health);
        installErrorReporting();
        void sendQueuedAnswers();
      });
    void ask();
    window.addEventListener("online", ask);
    return () => {
      live = false;
      clearTimeout(retry);
      window.removeEventListener("online", ask);
    };
  }, []);

  // For players who chose Urdu, the questions' Urdu (src/lib/urdu.ts). A dive under way takes it on
  // when it arrives; until then its questions show in English and Arabic.
  const urdu = settings.language === "ur";
  const [urduReady, setUrduReady] = useState(false);
  useEffect(() => {
    if (!urdu || urduReady) return;
    let live = true;
    let retry: ReturnType<typeof setTimeout> | null = null;
    const load = () =>
      void loadUrdu().then((loaded) => {
        if (!live) return;
        if (loaded) setUrduReady(true);
        else retry = setTimeout(load, 15_000);
      });
    load();
    window.addEventListener("online", load);
    return () => {
      live = false;
      if (retry) clearTimeout(retry);
      window.removeEventListener("online", load);
    };
  }, [urdu, urduReady]);
  const withoutUrdu = urduReady && isDiving(state) && state.questions.some((q) => withUrdu(q) !== q);
  useEffect(() => {
    if (withoutUrdu) dispatch({ type: "refresh", questions: state.questions.map(withUrdu) });
  }, [withoutUrdu, state.questions]);

  // Which dive is open today. The website asks its server, so a changed device clock can't
  // open tomorrow's dive; the copy of the game without a server uses the device clock.
  useEffect(() => {
    let live = true;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let rollover: ReturnType<typeof setTimeout> | null = null;
    const load = async () => {
      const health = await apiHealth();
      if (!live) return;
      if (!health && !SERVER_DAY) {
        const t = todayFromDevice(Date.now());
        setToday(t);
        rollover = setTimeout(load, Math.max(1_000, t.nextAt - Date.now() + 500));
        return;
      }
      const reply = health || SERVER_DAY ? await fetchToday() : null;
      if (!live) return;
      if (!reply) {
        retry = setTimeout(load, 20_000);
        return;
      }
      const offsetMs = Date.parse(reply.now) - Date.now();
      const nextAt = Date.parse(reply.nextAt);
      setToday({ dive: reply.dive, questionIds: reply.questionIds, easyQuestionIds: reply.easyQuestionIds ?? null, nextAt, offsetMs, source: "server" });
      // Ask again just after midnight (UK time) for the next dive.
      rollover = setTimeout(load, Math.min(2 ** 31 - 1, Math.max(1_000, nextAt - (Date.now() + offsetMs) + 1_500)));
    };
    void load();
    const again = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", again);
    return () => {
      live = false;
      if (retry) clearTimeout(retry);
      if (rollover) clearTimeout(rollover);
      document.removeEventListener("visibilitychange", again);
    };
  }, []);

  // Count this browser's visit, and its first dive, once a day each (src/lib/dayCount.ts). A tab
  // left open overnight counts when it is looked at again.
  const online = api !== null;
  const diving = isDiving(state);
  useEffect(() => {
    if (!online || !today) return;
    const count = () => {
      if (document.visibilityState !== "visible") return;
      void countDay("visit", today).then(() => (diving ? countDay("play", today) : undefined));
    };
    count();
    document.addEventListener("visibilitychange", count);
    return () => document.removeEventListener("visibilitychange", count);
  }, [online, today, diving]);

  // Count each daily dive once as begun and once as finished, for how many are given up. A finish
  // that could not be sent is tried again on the next load, from the saved dives.
  const dailyUnderWay = diving && state.mode === "daily" ? state.diveNumber : null;
  const easyUnderWay = state.easy ?? false;
  useEffect(() => {
    if (online && dailyUnderWay) void countDive("start", dailyUnderWay, easyUnderWay);
  }, [online, dailyUnderWay, easyUnderWay]);
  useEffect(() => {
    if (!online || !today) return;
    for (const d of history) if (d.mode === "daily" && d.diveNumber && d.diveNumber >= today - 1) void countDive("finish", d.diveNumber, d.easy ?? false);
  }, [online, today, history]);

  // The checker becomes usable mid-dive once the API answers.
  useEffect(() => {
    if (api && isDiving(state) && state.checkAvailable !== api.checker) dispatch({ type: "refresh", checkAvailable: api.checker });
  }, [api, state]);

  // Drive the countdowns while a question is previewing or open.
  const timed = state.phase === "preview" || state.phase === "answering";
  useEffect(() => {
    if (!timed) return;
    const tick = () => dispatch({ type: "tick", now: Date.now() });
    const id = window.setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timed]);

  const startedAtRef = useRef(0);
  useEffect(() => {
    startedAtRef.current = state.startedAt;
  }, [state.startedAt]);

  // Answers accepted since the bank was written, for the dive's questions (once per dive, if there is an API).
  const archiveLoaded = useRef(0);
  useEffect(() => {
    if (!api || !isDiving(state) || archiveLoaded.current === state.startedAt) return;
    archiveLoaded.current = state.startedAt;
    const startedAt = state.startedAt;
    void loadArchive(state.questions).then((loaded) => {
      if (!loaded || startedAt !== startedAtRef.current) return;
      dispatch({ type: "refresh", questions: loaded });
    });
  }, [api, state]);

  // Answers that need no queueing here: the server already has them (it saved them), or they
  // are in the device's queue (checkAnswerRemotely queues what it could not send; the effect
  // below queues the rest).
  const handledRef = useRef(new Set<string>());

  // An answer that is not on the list goes to the answer checker while the breath timer waits.
  const checkingKey = state.phase === "checking" && state.checking ? `${state.startedAt}|${state.round}|${state.checking.input}` : "";
  useEffect(() => {
    if (!checkingKey || !state.checking) return;
    const controller = new AbortController();
    const question = state.questions[state.round];
    const input = state.checking.input;
    const key = answerKey(state.startedAt, question.id, input);
    void checkAnswerRemotely(question, input).then((result) => {
      // Whatever the reply, the answer is now either on the server or in the device's queue.
      handledRef.current.add(key);
      if (controller.signal.aborted) return;
      dispatch({ type: "checkResult", result, now: Date.now() });
    });
    return () => controller.abort();
    // Only a new check (a new key) starts a request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkingKey]);

  // Answers kept for review without going through the checker (no checker, or no API when the
  // dive started) are queued on this device and sent once the API is reachable.
  useEffect(() => {
    const toQueue = answersToQueue(state.results, state.startedAt, handledRef.current);
    for (const a of toQueue) {
      handledRef.current.add(a.key);
      queueForReview({ questionId: a.questionId, input: a.input, at: Date.now() });
    }
    // With an API but no checker, the server saves answers for its reviewers: send them now
    // rather than at the next page load.
    if (toQueue.length && api) void sendQueuedAnswers();
  }, [state.results, state.startedAt, api]);

  // Resume an unfinished dive after a reload (once the date is known).
  const restoreChecked = useRef(false);
  useEffect(() => {
    if (!today || restoreChecked.current) return;
    restoreChecked.current = true;
    const progress = loadDailyProgress();
    const restored = restoredState(progress, today, Date.now());
    if (restored) queueMicrotask(() => dispatch({ type: "restore", state: restored }));
    else if (progress) saveDailyProgress(null);
  }, [today]);

  // Keep an unfinished dive in storage, writing only when the dive moves on.
  const savedKey = useRef("");
  useEffect(() => {
    if (!restoreChecked.current || !isDiving(state) || (state.mode === "daily" && state.diveNumber === null)) return;
    const checking = state.phase === "checking" && state.checking;
    const phase = checking ? "answering" : (state.phase as DailyProgress["phase"]);
    const phaseEndsAt = checking ? Date.now() + state.checking!.remainingMs : state.phaseEndsAt;
    const key = `${state.startedAt}|${phase}|${state.round}|${state.results.length}|${checking ? "c" : state.phaseEndsAt}|${state.pendingInput}|${state.unlistedTries ?? 0}`;
    if (key === savedKey.current) return;
    savedKey.current = key;
    saveDailyProgress({
      mode: state.mode,
      replayOf: state.replayOf ?? null,
      unlistedTries: state.unlistedTries ?? 0,
      diveNumber: state.diveNumber ?? 0,
      questionIds: state.questions.map((q) => q.id),
      phase,
      round: state.round,
      phaseEndsAt,
      heldUntil: checking ? null : (state.heldUntil ?? null),
      startedAt: state.startedAt,
      results: state.results,
      pendingInput: checking ? state.checking!.input : state.pendingInput,
      ...(state.reloadGrace ? { graceRound: state.reloadGrace.round, graceUsedMs: state.reloadGrace.usedMs } : {}),
      ...(state.easy ? { easy: true } : {}),
    });
  }, [state]);

  // Note when the page is left, so a reload's time can be given back to the breath (restoredState).
  useEffect(() => {
    const left = () => {
      const progress = loadDailyProgress();
      if (progress) saveDailyProgress({ ...progress, leftAt: Date.now() });
    };
    window.addEventListener("pagehide", left);
    return () => window.removeEventListener("pagehide", left);
  }, []);

  // Remember each finished dive once and credit the career rank.
  const recorded = useRef(0);
  useEffect(() => {
    if (state.phase !== "finished" || recorded.current === state.startedAt) return;
    recorded.current = state.startedAt;
    const id = diveId(state);
    const points = totalPoints(state);
    historyStore.set(
      recordDive({
        id,
        mode: state.mode,
        diveNumber: state.diveNumber,
        at: state.now,
        points,
        grades: state.results.map((r) => r.grade),
        questionIds: state.questions.map((q) => q.id),
        ...(state.replayOf ? { replayOf: state.replayOf } : {}),
        ...(state.easy ? { easy: true } : {}),
        rounds: state.results,
      })
    );
    saveDailyProgress(null);
    // Career progress: counted once per dive, practice and easy dives at half and capped per day.
    const before = rankStore.getSnapshot();
    const credit = creditDive(before, { id, mode: state.easy ? "practice" : state.mode, points, at: state.now });
    saveRankProgress(credit.progress);
    rankStore.set(credit.progress);
    creditStore.set({ diveId: id, gained: credit.gained, before: before.points, after: credit.progress.points, mode: state.mode });
  }, [state]);

  // Every question shown, in any kind of dive, is remembered so practice does not repeat it soon.
  const shownId = isDiving(state) ? state.questions[state.round]?.id : undefined;
  useEffect(() => {
    if (shownId) markQuestionAsked(shownId);
  }, [shownId]);

  // Sound cues for what just happened.
  useEffect(() => setSoundEnabled(settings.sound), [settings.sound]);
  const previous = useRef(state);
  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (before === state || before.startedAt !== state.startedAt) return;
    if (before.phase === "preview" && state.phase === "answering") sounds.go();
    if (state.phase === "answering") {
      const secs = Math.ceil(timeLeft(state) / 1000);
      const was = before.phase === "answering" ? Math.ceil(timeLeft(before) / 1000) : Infinity;
      if (secs >= 1 && secs <= 5 && secs < was) sounds.tick();
    }
    if (state.phase === "reveal" && before.phase !== "reveal") {
      const r = state.results[state.round];
      if (r?.outcome === "accepted" && r.grade) sounds.accept(r.grade);
      else if (r?.outcome === "rejected") sounds.reject();
      else sounds.timeout();
    }
    if (state.phase === "finished" && before.phase !== "finished") sounds.finish();
  }, [state]);

  // Easy mode (Settings) switches the daily dive and practice to their easy versions; a dive
  // already under way keeps the mode it started in.
  const easy = settings.easy;
  const startDaily = useCallback(() => {
    if (!today || historyStore.getSnapshot().some((d) => d.id === dailyDiveId(today, easy))) return false;
    sounds.start();
    setSelectedDiveId(null);
    dispatch({
      type: "start",
      questions: dailyQuestions(today, easy ? todayInfo.easyQuestionIds : todayInfo.questionIds, QUESTIONS_PER_GAME, easy),
      now: Date.now(),
      mode: "daily",
      diveNumber: today,
      checkAvailable: api?.checker ?? false,
      introMs: DIVE_INTRO_MS,
      easy,
    });
    return true;
  }, [today, todayInfo.questionIds, todayInfo.easyQuestionIds, api, easy]);

  const startPractice = useCallback(
    (options: PracticeOptions = {}) => {
      let questions: Question[];
      if (options.replay) {
        questions = dailyQuestions(options.replay.dive, options.replay.questionIds);
      } else if (options.challenge) {
        questions = options.challenge.questionIds.map((id) => getQuestion(id)).filter((q): q is Question => !!q);
      } else {
        // Questions not asked on this device come first; today's daily ones are left until last.
        const todays = today ? dailyQuestions(today, easy ? todayInfo.easyQuestionIds : todayInfo.questionIds, QUESTIONS_PER_GAME, easy) : [];
        const asked = [...loadAskedQuestionIds(), ...todays.map((q) => q.id)];
        const all = easy ? EASY_QUESTIONS : QUESTIONS;
        const pool = options.category ? all.filter((q) => q.category === options.category) : all;
        questions = pickGameQuestions(pool, { asked });
      }
      if (questions.length === 0) return;
      const now = Date.now();
      if (options.challenge) challengeScores.set(`practice-${now}`, options.challenge.points);
      sounds.start();
      setSelectedDiveId(null);
      dispatch({
        type: "start",
        questions,
        now,
        mode: "practice",
        replayOf: options.replay?.dive ?? null,
        checkAvailable: api?.checker ?? false,
        introMs: DIVE_INTRO_MS,
        easy,
      });
    },
    [today, todayInfo.questionIds, todayInfo.easyQuestionIds, api, easy]
  );

  // A challenge link (#challenge=…) opened the page or was pasted into it: offer it, and tidy
  // the address so a reload does not offer it again.
  const [pendingChallenge, setPendingChallenge] = useState<Challenge | null>(null);
  useEffect(() => {
    const read = () => {
      const challenge = parseChallenge(window.location.hash, (id) => ASKABLE.has(id));
      if (!window.location.hash.startsWith("#challenge=")) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setPendingChallenge(challenge);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const acceptChallenge = useCallback(() => {
    if (!pendingChallenge) return;
    startPractice({ challenge: pendingChallenge });
    setPendingChallenge(null);
  }, [pendingChallenge, startPractice]);
  const startReplay = useCallback(
    async (dive: number) => {
      if (!today || dive < 1 || dive >= today) return false;
      let questionIds: string[] | null = null;
      if (api || SERVER_DAY) {
        const past = await fetchPastDive(dive);
        if (!past) return false;
        questionIds = easy && past.easyQuestionIds?.length ? past.easyQuestionIds : past.questionIds;
      }
      startPractice({ replay: { dive, questionIds: questionIds ?? dailyQuestions(dive, null, QUESTIONS_PER_GAME, easy).map((q) => q.id) } });
      return true;
    },
    [today, api, startPractice, easy]
  );

  const dismissChallenge = useCallback(() => setPendingChallenge(null), []);

  const submitAnswer = useCallback((input: string) => {
    sounds.prime();
    dispatch({ type: "submit", input, now: Date.now() });
  }, []);
  const acceptSuggestion = useCallback(() => {
    sounds.prime();
    dispatch({ type: "acceptSuggestion", now: Date.now() });
  }, []);
  const declineSuggestion = useCallback(() => dispatch({ type: "declineSuggestion", now: Date.now() }), []);
  const keepPending = useCallback(() => dispatch({ type: "keepPending", now: Date.now() }), []);
  const skipQuestion = useCallback(() => dispatch({ type: "skip", now: Date.now() }), []);
  const typeAnswer = useCallback((input: string) => dispatch({ type: "draft", input, now: Date.now() }), []);
  const pauseBreath = useCallback(() => dispatch({ type: "pause", now: Date.now() }), []);
  const resumeBreath = useCallback(() => dispatch({ type: "resume", now: Date.now() }), []);

  const nextQuestion = useCallback(() => {
    sounds.prime();
    dispatch({ type: "next", now: Date.now() });
  }, []);

  const leaveDive = useCallback(() => {
    saveDailyProgress(null);
    dispatch({ type: "reset" });
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    const next = { ...settingsStore.getSnapshot(), ...patch };
    saveSettings(next);
    if (!next.counted) forgetCounts();
    settingsStore.set(next);
  }, []);

  const forgetHistory = useCallback(() => {
    clearHistory();
    historyStore.set([]);
    rankStore.set(EMPTY_PROGRESS);
    creditStore.set(null);
    setSelectedDiveId(null);
    dispatch({ type: "reset" });
  }, []);

  const reloadSaved = useCallback(() => {
    historyStore.set(loadHistory());
    settingsStore.set(loadSettings());
    rankStore.set(loadRankProgress());
    creditStore.set(null);
    setSelectedDiveId(null);
  }, []);

  const todayDaily = useMemo(() => (today ? (history.find((d) => d.id === dailyDiveId(today, easy)) ?? null) : null), [history, today, easy]);
  const dailyInProgress = state.mode === "daily" && isDiving(state);

  const shownDive = useMemo<ShownDive | null>(() => {
    const selected = selectedDiveId ? shownFromRecord(history.find((d) => d.id === selectedDiveId)) : null;
    if (selected) return selected;
    if (state.phase === "finished") {
      return {
        id: diveId(state),
        mode: state.mode,
        diveNumber: state.diveNumber,
        replayOf: state.replayOf ?? null,
        at: state.now,
        questions: state.questions,
        results: state.results,
        easy: state.easy ?? false,
      };
    }
    return shownFromRecord(todayDaily ?? undefined) ?? shownFromRecord([...history].reverse().find((d) => d.rounds));
  }, [selectedDiveId, history, state, todayDaily]);

  const shownChallengeScore = shownDive && challengeScores.has(shownDive.id) ? challengeScores.get(shownDive.id) : undefined;

  const value = useMemo(
    () => ({
      state,
      history,
      settings,
      settingsLoaded,
      rankProgress,
      lastCredit,
      today,
      todayDaily,
      dailyInProgress,
      shownDive,
      api,
      urduReady,
      startDaily,
      startPractice,
      startReplay,
      pendingChallenge,
      acceptChallenge,
      dismissChallenge,
      shownChallengeScore,
      submitAnswer,
      acceptSuggestion,
      declineSuggestion,
      keepPending,
      skipQuestion,
      typeAnswer,
      pauseBreath,
      resumeBreath,
      nextQuestion,
      leaveDive,
      showDive: setSelectedDiveId,
      updateSettings,
      forgetHistory,
      reloadSaved,
    }),
    [state, history, settings, settingsLoaded, rankProgress, lastCredit, today, todayDaily, dailyInProgress, shownDive, api, urduReady, startDaily, startPractice, startReplay, pendingChallenge, acceptChallenge, dismissChallenge, shownChallengeScore, submitAnswer, acceptSuggestion, declineSuggestion, keepPending, skipQuestion, typeAnswer, pauseBreath, resumeBreath, nextQuestion, leaveDive, updateSettings, forgetHistory, reloadSaved]
  );
  return (
    <GameContext.Provider value={value}>
      <LanguageContext.Provider value={settings.language ?? "en"}>{children}</LanguageContext.Provider>
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used inside <GameProvider>");
  return ctx;
}
