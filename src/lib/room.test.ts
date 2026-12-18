import { describe, expect, it } from "vitest";
import { getQuestion, type Question } from "./questions";
import {
  checked,
  join,
  newRoom,
  rematch,
  ROOM_EASY_TURN_MS,
  ROOM_MAX_LIVES,
  ROOM_START_LIVES,
  ROOM_TURN_MS,
  ROOM_TURNS_PER_DIVER,
  start,
  submit,
  timeout,
  viewFor,
  type RoomState,
} from "./room";

const Q = getQuestion("quran-surahs") as Question;
const NOW = 1_000_000;

function twoPlayers(): RoomState {
  let s = newRoom("ABCD");
  s = join(s, "a", "Amina").state;
  s = join(s, "b", "Bilal").state;
  return start(s, "a", ["quran-surahs", "prophets-names", "quran-animals"], NOW).state;
}

const answerOf = (level: number) => Q.answers.find((a) => a.level === level && !a.archive)!;

describe("live multiplayer room (Shared Breath)", () => {
  it("lets players join a lobby; the first is host, and names are kept apart", () => {
    let s = newRoom("ABCD");
    s = join(s, "a", "Amina").state;
    const second = join(s, "b", "amina");
    expect(second.state.players.map((p) => p.name)).toEqual(["Amina", "amina 2"]);
    expect(second.state.hostId).toBe("a");
    expect(join(s, "c", "").error).toBe("no_name");
  });

  it("only the host starts, and only with two players or more", () => {
    let s = join(newRoom("ABCD"), "a", "Amina").state;
    expect(start(s, "a", ["quran-surahs"], NOW).error).toBe("too_few");
    s = join(s, "b", "Bilal").state;
    expect(start(s, "b", ["quran-surahs"], NOW).error).toBe("not_host");
    const started = start(s, "a", ["quran-surahs"], NOW).state;
    expect(started).toMatchObject({ phase: "playing", questionId: "quran-surahs", turnId: "a", turnEndsAt: NOW + ROOM_TURN_MS });
    expect(join(started, "c", "Late").error).toBe("started");
  });

  it("scores a listed answer by rarity and passes the turn; a repeat or a wrong answer does not pass it", () => {
    let s = twoPlayers();
    const common = answerOf(1);
    const r = submit(s, "a", common.text, Q, NOW + 1_000);
    expect(r.kind).toBe("done");
    s = (r as { state: RoomState }).state;
    expect(s.players[0].points).toBe(5);
    expect(s.turnId).toBe("b");
    // Bilal repeats it: no points, still his turn.
    s = (submit(s, "b", common.text, Q, NOW + 2_000) as { state: RoomState }).state;
    expect(s.turnId).toBe("b");
    expect(s.feed.at(-1)).toMatchObject({ kind: "repeat", playerId: "b" });
    // Not his turn: ignored.
    expect(submit(s, "a", answerOf(2).text, Q, NOW + 2_500).kind).toBe("ignored");
  });

  it("gives a breath back for a Shaykh al-Islam answer, up to the most a diver can hold", () => {
    let s = twoPlayers();
    s = { ...s, players: s.players.map((p) => (p.id === "a" ? { ...p, lives: 1 } : p)) };
    s = (submit(s, "a", answerOf(6).text, Q, NOW + 1_000) as { state: RoomState }).state;
    expect(s.players[0].lives).toBe(2);
    expect(s.feed.some((f) => f.kind === "breathBack")).toBe(true);
    expect(ROOM_START_LIVES).toBeLessThan(ROOM_MAX_LIVES);
  });

  it("takes a breath from whoever runs out, and ends with the last diver in", () => {
    let s = twoPlayers();
    s = timeout(s, NOW + ROOM_TURN_MS);
    expect(s.players[0].lives).toBe(ROOM_START_LIVES - 1);
    expect(s.turnId).toBe("b");
    s = timeout(s, s.turnEndsAt!);
    s = timeout(s, s.turnEndsAt!); // Amina's last breath
    expect(s.phase).toBe("finished");
    expect(s.winnerId).toBe("b");
    // A timeout before the breath is out does nothing.
    expect(timeout(twoPlayers(), NOW + 1_000).version).toBe(twoPlayers().version);
  });

  it("holds the breath for the first unknown answer of a turn while it is checked, then runs on", () => {
    let s = twoPlayers();
    const r = submit(s, "a", "Surah of the Unknown", Q, NOW + 5_000);
    expect(r).toMatchObject({ kind: "check", paused: true });
    s = (r as { state: RoomState }).state;
    expect(s.turnEndsAt).toBeNull();
    expect(s.pausedLeft).toBe(ROOM_TURN_MS - 5_000);
    // Wrong: the breath runs on from where it was, still Amina's turn.
    s = checked(s, "a", "Surah of the Unknown", { kind: "rejected", reason: "Not a surah." }, true, NOW + 9_000);
    expect(s.turnEndsAt).toBe(NOW + 9_000 + ROOM_TURN_MS - 5_000);
    expect(s.turnId).toBe("a");
    // A second unknown answer on the same turn is checked with the breath running.
    const second = submit(s, "a", "Another Made-up One", Q, NOW + 10_000);
    expect(second).toMatchObject({ kind: "check", paused: false });
  });

  it("scores an answer the checker accepts, and counts a slow check as not this time", () => {
    let s = (submit(twoPlayers(), "a", "Surat al-Hamd", Q, NOW + 1_000) as { state: RoomState }).state;
    s = checked(s, "a", "Surat al-Hamd", { kind: "accepted", answer: { id: "arc-9", text: "Al-Fatihah", level: 3 } }, true, NOW + 3_000);
    expect(s.players[0].points).toBe(25);
    expect(s.used).toContain("arc-9");
    expect(s.turnId).toBe("b");
    let t = (submit(twoPlayers(), "a", "Slow One", Q, NOW + 1_000) as { state: RoomState }).state;
    t = checked(t, "a", "Slow One", { kind: "unknown", tooSlow: true }, true, NOW + 7_000);
    expect(t.feed.at(-1)).toMatchObject({ kind: "checkTooSlow" });
    expect(t.turnId).toBe("a");
  });

  it("moves to the next question once every diver still in has had their turns", () => {
    let s = twoPlayers();
    for (let i = 0; i < 2 * ROOM_TURNS_PER_DIVER; i++) s = timeout({ ...s, players: s.players.map((p) => ({ ...p, lives: 9 })) }, s.turnEndsAt!);
    expect(s.questionId).toBe("prophets-names");
    expect(s.used).toEqual([]);
  });

  it("gives an easy string a longer turn", () => {
    let s = newRoom("EASY", ROOM_EASY_TURN_MS);
    s = join(join(s, "a", "Amina").state, "b", "Bilal").state;
    s = start(s, "a", ["quran-surahs"], NOW).state;
    expect(s.turnEndsAt).toBe(NOW + ROOM_EASY_TURN_MS);
    expect(ROOM_EASY_TURN_MS).toBeGreaterThan(ROOM_TURN_MS);
    expect(rematch({ ...s, phase: "finished" }, "a").turnMs).toBe(ROOM_EASY_TURN_MS);
  });

  it("starts a rematch with the same divers, and never shows the questions still to come", () => {
    let s = twoPlayers();
    expect(viewFor(s, "a")).not.toHaveProperty("deck");
    expect(viewFor(s, "a")).toMatchObject({ you: "a", questionsLeft: 2 });
    s = timeout(timeout(timeout(s, s.turnEndsAt!), NOW + 2 * ROOM_TURN_MS), NOW + 3 * ROOM_TURN_MS);
    expect(s.phase).toBe("finished");
    expect(rematch(s, "b").phase).toBe("finished"); // only the host
    expect(rematch(s, "a")).toMatchObject({ phase: "lobby", hostId: "a" });
  });
});
