import { describe, expect, it } from "vitest";
import urdu from "@/data/questions.ur.json";
import { getQuestion, QUESTIONS, type Question } from "./questions";
import {
  checked,
  cleanSettings,
  configure,
  defaultSettings,
  disconnect,
  join,
  newRoom,
  next,
  nextWake,
  rematch,
  roomQuestions,
  ROOM_CHECK_CAP_MS,
  ROOM_REVEAL_MS,
  ROOM_TRIES,
  SPEED_BONUS,
  start,
  submit,
  tick,
  viewFor,
  type RoomState,
  type SubmitOutcome,
} from "./room";
import { addUrdu, type UrduBank } from "./urdu";

const Q = getQuestion("quran-surahs") as Question;
const NOW = 1_000_000;
const DECK = ["quran-surahs", ...QUESTIONS.map((q) => q.id).filter((id) => id !== "quran-surahs")].slice(0, 16);

function lobby(n = 3): RoomState {
  let s = newRoom("ABCD");
  for (const [id, name] of [["a", "Amina"], ["b", "Bilal"], ["c", "Ciya"]].slice(0, n)) s = join(s, id, name).state;
  return s;
}

function started(n = 3, questions = 5): RoomState {
  const s = configure(lobby(n), "a", { questions }).state;
  return start(s, "a", DECK, NOW).state;
}

const answerOf = (level: number, nth = 0) => Q.answers.filter((a) => a.level === level && !a.archive)[nth]!;
const stateOf = (r: SubmitOutcome): RoomState => (r as { state: RoomState }).state;

describe("live multiplayer room (Halaqa)", () => {
  it("lets players join a lobby; the first is host, and names are kept apart", () => {
    let s = newRoom("ABCD");
    s = join(s, "a", "Amina").state;
    const second = join(s, "b", "amina");
    expect(second.state.players.map((p) => p.name)).toEqual(["Amina", "amina 2"]);
    expect(second.state.hostId).toBe("a");
    expect(join(s, "c", "").error).toBe("no_name");
  });

  it("lets only the host change the settings, in the lobby, to offered values only", () => {
    const s = lobby();
    expect(configure(s, "b", { questions: 15 }).error).toBe("not_host");
    const set = configure(s, "a", { questions: 15, seconds: 45, easy: true }).state;
    expect(set.settings).toEqual({ questions: 15, seconds: 45, easy: true });
    expect(cleanSettings({ questions: 7, seconds: 999, easy: "yes" }, defaultSettings())).toEqual(defaultSettings());
    expect(defaultSettings(true).seconds).toBeGreaterThan(defaultSettings().seconds);
  });

  it("only the host starts, with two players or more, and deals the chosen number of questions", () => {
    const one = lobby(1);
    expect(start(one, "a", DECK, NOW).error).toBe("too_few");
    expect(start(lobby(), "b", DECK, NOW).error).toBe("not_host");
    const s = started(3, 10);
    expect(s).toMatchObject({ phase: "question", round: 1, questionId: "quran-surahs", endsAt: NOW + 30_000 });
    expect(s.deck).toHaveLength(9);
    expect(viewFor(s, "a")).toMatchObject({ totalRounds: 10, round: 1 });
    expect(join(s, "d", "Late").error).toBe("started");
  });

  it("lets everyone answer the same question at once, and keeps the answers private until it is over", () => {
    let s = started();
    s = stateOf(submit(s, "a", answerOf(1).text, Q, NOW + 2_000));
    expect(s.entries.a.status).toBe("right");
    // Bilal can still answer, even with the same answer.
    s = stateOf(submit(s, "b", answerOf(1).text, Q, NOW + 3_000));
    expect(s.entries.b.status).toBe("right");
    const bilalSees = viewFor(s, "b");
    expect(bilalSees.mine?.playerId).toBe("b");
    expect(JSON.stringify(bilalSees)).not.toContain('"a","status"');
    expect(bilalSees.done.sort()).toEqual(["a", "b"]);
    expect(bilalSees.players.every((p) => p.points === 0)).toBe(true);
    // A second answer from Amina is ignored: she already has hers.
    expect(submit(s, "a", answerOf(2).text, Q, NOW + 4_000).kind).toBe("ignored");
  });

  it("scores rarity plus a speed bonus by order once everyone has answered, then shows the results", () => {
    let s = started();
    s = stateOf(submit(s, "b", answerOf(1).text, Q, NOW + 1_000)); // first: 5 + 15
    s = stateOf(submit(s, "c", answerOf(6).text, Q, NOW + 2_000)); // second: 100 + 10
    expect(s.phase).toBe("question");
    s = stateOf(submit(s, "a", answerOf(3).text, Q, NOW + 3_000)); // third: 25 + 5
    expect(s.phase).toBe("reveal");
    expect(s.endsAt).toBe(NOW + 3_000 + ROOM_REVEAL_MS);
    expect(s.players.map((p) => p.points)).toEqual([25 + SPEED_BONUS[2], 5 + SPEED_BONUS[0], 100 + SPEED_BONUS[1]]);
    expect(s.rounds[0].results.find((r) => r.playerId === "b")).toMatchObject({ place: 1, bonus: 15, points: 5 });
  });

  it("gives each diver a few tries; out of tries counts as done, with no points", () => {
    let s = started(2);
    const near = Q.nearMisses[0];
    for (let i = 0; i < ROOM_TRIES; i++) {
      const r = submit(s, "a", near ? near.text : `Made-up ${i}`, Q, NOW + 1_000 + i);
      s = r.kind === "check" ? checked(r.state, "a", r.text, { kind: "rejected", reason: "No." }, NOW + 1_500 + i) : stateOf(r);
    }
    expect(s.entries.a).toMatchObject({ status: "out" });
    expect(s.entries.a.wrong).toHaveLength(ROOM_TRIES);
    s = stateOf(submit(s, "b", answerOf(2).text, Q, NOW + 5_000));
    expect(s.phase).toBe("reveal");
    expect(s.players[0].points).toBe(0);
  });

  it("counts a checked answer from when it was sent, and lets a late check land within the cap", () => {
    let s = started(2);
    const r = submit(s, "a", "Surat al-Hamd", Q, NOW + 1_000);
    expect(r.kind).toBe("check");
    s = stateOf(r);
    s = stateOf(submit(s, "b", answerOf(1).text, Q, NOW + 2_000));
    // Time is up while the check is out: the question waits for it.
    const end = NOW + 30_000;
    expect(tick(s, end).phase).toBe("question");
    expect(nextWake(s)).toBe(end + ROOM_CHECK_CAP_MS);
    s = checked(s, "a", "Surat al-Hamd", { kind: "accepted", answer: { id: "arc-9", text: "Al-Fatihah", level: 3 } }, end + 1_000);
    expect(s.phase).toBe("reveal");
    // Amina sent hers first, so she gets the first bonus.
    expect(s.players[0].points).toBe(25 + SPEED_BONUS[0]);
    expect(s.rounds[0].results[0]).toMatchObject({ checked: true, place: 1 });
  });

  it("reveals when time is up, dropping checks past the cap, and moves on after the reveal", () => {
    let s = started(2, 5);
    s = stateOf(submit(s, "a", "Slow One", Q, NOW + 1_000));
    s = tick(s, NOW + 30_000 + ROOM_CHECK_CAP_MS);
    expect(s.phase).toBe("reveal");
    expect(s.rounds[0].results.every((r) => r.points === 0)).toBe(true);
    expect(tick(s, s.endsAt! - 1).phase).toBe("reveal");
    s = tick(s, s.endsAt!);
    expect(s).toMatchObject({ phase: "question", round: 2, questionId: DECK[1] });
  });

  it("ends after the chosen number of questions, with the top scorer (or tied scorers) winning", () => {
    let s = started(2, 5);
    for (let round = 1; round <= 5; round++) {
      const q = getQuestion(s.questionId!) as Question;
      const pick = q.answers.find((a) => !a.archive)!;
      s = stateOf(submit(s, "a", pick.text, q, s.endsAt! - 20_000));
      s = tick(s, s.endsAt!);
      expect(s.phase).toBe("reveal");
      // Only the host can skip the rest of the reveal.
      expect(next(s, "b", NOW)).toBe(s);
      s = next(s, "a", NOW);
    }
    expect(s.phase).toBe("finished");
    expect(s.rounds).toHaveLength(5);
    expect(s.winnerIds).toEqual(["a"]);
    const again = rematch(s, "a");
    expect(again).toMatchObject({ phase: "lobby", settings: { questions: 5 } });
    expect(again.players.every((p) => p.points === 0)).toBe(true);
    expect(rematch(s, "b").phase).toBe("finished");
  });

  it("does not wait for a diver who has dropped out", () => {
    let s = started(2);
    s = stateOf(submit(s, "a", answerOf(1).text, Q, NOW + 1_000));
    s = disconnect(s, "b", NOW + 2_000);
    expect(s.phase).toBe("reveal");
  });

  it("gives the room a host who is there when everyone had dropped out", () => {
    let s = tick(started(2), NOW + 60_000);
    expect(s.phase).toBe("reveal");
    s = disconnect(s, "a", NOW + 60_000);
    s = disconnect(s, "b", NOW + 60_000); // the last to go keeps the room, but may not be the one who returns
    const back = join(s, "a", "Amina").state;
    expect(back.hostId).toBe("a");
    expect(next(back, "a", NOW + 60_000).phase).toBe("question");
    // A host who is still there keeps the room.
    expect(join(disconnect(started(3), "b", NOW), "b", "Bilal").state.hostId).toBe("a");
  });

  it("keeps names apart when a player comes back under another player's name", () => {
    const s = join(started(3), "b", "Amina").state;
    expect(s.players.map((p) => p.name)).toEqual(["Amina", "Amina 2", "Ciya"]);
    expect(join(s, "a", "Amina").state.players[0].name).toBe("Amina");
  });

  it("is never asked a question of today's daily dives", () => {
    const schedule = { dives: [["a", "b"], ["c", "d"], ["e", "c"]], easy: [["b"], ["e"], ["a", "f"]] };
    // Nothing new is left after today's "c", "d" and "e": earlier days fill the game.
    expect(roomQuestions(schedule, 2, false).sort()).toEqual(["a", "b"]);
    expect(roomQuestions(schedule, 1, false).sort()).toEqual(["c", "d", "e"]);
    expect(roomQuestions(schedule, 2, true).sort()).toEqual(["a", "f"]);
    // Past the end of the schedule there is still a game.
    expect(roomQuestions(schedule, 9, false).sort()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("never shows the questions still to come", () => {
    const view = viewFor(started(), "a");
    expect(view).not.toHaveProperty("deck");
    expect(JSON.stringify(view)).not.toContain(`"${DECK[2]}"`);
  });
});

describe("answers a Halaqa cannot settle", () => {
  it("does not call an answer the checker was unsure of wrong, though it uses a try", () => {
    const s = stateOf(submit(started(), "a", "Wxyzzy Qqqq", Q, NOW + 1_000));
    const unsure = checked(s, "a", "Wxyzzy Qqqq", { kind: "unknown", tooSlow: false }, NOW + 2_000);
    expect(unsure.entries.a.wrong).toEqual([{ text: "Wxyzzy Qqqq", reason: "", unsure: true }]);
    const no = checked(s, "a", "Wxyzzy Qqqq", { kind: "rejected", reason: "No.", reasonAr: "لا." }, NOW + 2_000);
    expect(no.entries.a.wrong).toEqual([{ text: "Wxyzzy Qqqq", reason: "No.", reasonAr: "لا." }]);
  });

  it("asks which book a shared name means without using a try", () => {
    const books = getQuestion("books-fiqh") as Question;
    const s = { ...started(), questionId: books.id };
    const asked = stateOf(submit(s, "a", "al-Mabsut", books, NOW + 1_000));
    expect(asked.entries.a).toMatchObject({ status: "thinking", wrong: [], whichBook: { text: "al-Mabsut" } });
    // The author alone then says which.
    expect(stateOf(submit(asked, "a", "Sarakhsi", books, NOW + 2_000)).entries.a).toMatchObject({ status: "right", wrong: [] });
    const then = stateOf(submit(asked, "a", "Wxyzzy Qqqq", books, NOW + 2_000));
    expect(then.entries.a.whichBook).toBeNull();
  });
});

describe("a Halaqa with Urdu speakers", () => {
  // The server's copy of a question always has its Urdu, whatever language each diver plays in.
  const [animals, books] = structuredClone(["quran-animals", "books-fiqh"].map((id) => getQuestion(id) as Question));
  addUrdu([animals, books], urdu as unknown as UrduBank);
  const asking = (q: Question) => ({ ...started(2), questionId: q.id });

  it("takes answers in any of the languages for the same points, and shows them by both names", () => {
    let s = stateOf(submit(asking(animals), "a", "Bee", animals, NOW + 1_000));
    s = stateOf(submit(s, "b", "شہد کی مکھی", animals, NOW + 2_000));
    expect(s.phase).toBe("reveal");
    const [first, second] = s.rounds.at(-1)!.results;
    expect(second).toMatchObject({ text: first.text, textUr: "شہد کی مکھی", points: first.points, grade: first.grade });
    expect(first.textUr).toBe("شہد کی مکھی");
  });

  it("gives the reason for a wrong try in Arabic and Urdu too, and asks for the author of a title typed in Arabic letters", () => {
    const wrong = stateOf(submit(asking(animals), "a", "بلی", animals, NOW + 1_000)).entries.a.wrong[0];
    expect(wrong).toMatchObject({ text: "بلی", nearMiss: true, reasonAr: expect.stringMatching(/القطة/), reasonUr: expect.stringMatching(/قرآن/) });
    expect(stateOf(submit(asking(books), "a", "المبسوط", books, NOW + 1_000)).entries.a).toMatchObject({ wrong: [], whichBook: { text: "المبسوط" } });
    const s = stateOf(submit(asking(animals), "a", "Wxyzzy Qqqq", animals, NOW + 1_000));
    const no = checked(s, "a", "Wxyzzy Qqqq", { kind: "rejected", reason: "No.", reasonUr: "نہیں۔" }, NOW + 2_000);
    expect(no.entries.a.wrong).toEqual([{ text: "Wxyzzy Qqqq", reason: "No.", reasonUr: "نہیں۔" }]);
  });
});
