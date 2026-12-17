"use client";

// Friends' groups: a private leaderboard of daily dive totals (src/lib/groups.ts).

import { useCallback, useEffect, useState } from "react";
import {
  codeFrom,
  fetchBoard,
  GROUP_NAME_MAX,
  inviteLink,
  joinGroup,
  leaveGroup,
  loadGroups,
  makeGroup,
  MAX_GROUPS,
  NICKNAME_MAX,
  postDailyScore,
  type Board,
  type Membership,
} from "@/lib/groups";
import { useGame } from "../GameProvider";

/** A ?group=CODE invite in the address, taken once and removed from it. */
function takeInviteCode(): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  const code = url.searchParams.get("group");
  if (!code) return "";
  url.searchParams.delete("group");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return codeFrom(code);
}

/** The member with the most points over the last 7 daily dives (ties share it), or null. */
export function weeksBest(board: Board): { names: string[]; week: number } | null {
  const top = Math.max(0, ...board.members.map((m) => m.week));
  if (top === 0) return null;
  return { names: board.members.filter((m) => m.week === top).map((m) => m.nickname), week: top };
}

function BoardTable({ board }: { board: Board }) {
  if (!board.members.length) return null;
  const best = weeksBest(board);
  return (
    <>
      {best && (
        <p className="board-best">
          <span aria-hidden>🏅</span> Best diver this week: <bdi>{best.names.join(" & ")}</bdi>, {best.week} points over the last 7 dives
        </p>
      )}
      <ol className="board">
        {board.members.map((m, i) => (
          <li key={m.nickname} className="board-row" data-you={m.you || undefined}>
            <span className="board-place">{m.points === null ? "–" : i + 1}</span>
            <span className="board-name">
              <bdi>{m.nickname}</bdi>
              {m.you && <span className="board-you"> (you)</span>}
            </span>
            <span className="board-points">{m.points === null ? "not yet" : `${m.points} pts`}</span>
            <span className="board-week" title={`Last 7 daily dives`}>
              week {m.week}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

function GroupCard({ membership, today, onLeft }: { membership: Membership; today: number; onLeft: () => void }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let live = true;
    if (today > 0) void fetchBoard(membership, today).then((b) => live && setBoard(b));
    return () => {
      live = false;
    };
  }, [membership, today]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(membership.code));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="group">
      <p className="group-head">
        <strong>
          <bdi>{membership.name}</bdi>
        </strong>{" "}
        <span className="group-code">code {membership.code}</span>
      </p>
      {board ? <BoardTable board={board} /> : <p className="card-note">Loading today&rsquo;s board…</p>}
      <div className="group-actions">
        <button type="button" className="px-btn px-btn-ghost" onClick={copy}>
          {copied ? "Link copied" : "Copy invite link"}
        </button>
        <button
          type="button"
          className="px-btn px-btn-ghost"
          disabled={leaving}
          onClick={async () => {
            if (!window.confirm(`Leave ${membership.name}? Your nickname and scores in it are deleted.`)) return;
            setLeaving(true);
            if (await leaveGroup(membership)) onLeft();
            setLeaving(false);
          }}
        >
          Leave
        </button>
      </div>
    </div>
  );
}

/** The home screen's card: your groups and today's boards, or a way to make or join one. */
export function FriendsCard() {
  const { today, api } = useGame();
  const [groups, setGroups] = useState<Membership[]>([]);
  const [mode, setMode] = useState<"none" | "make" | "join">("none");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Read once on arrival: this device's groups, and an invite link's code.
    const invited = takeInviteCode();
    queueMicrotask(() => {
      setGroups(loadGroups());
      if (invited) {
        setCode(invited);
        setMode("join");
        document.getElementById("friends-title")?.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    });
  }, []);
  const refresh = useCallback(() => setGroups(loadGroups()), []);

  if (!api) return null;
  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = mode === "make" ? await makeGroup(name.trim(), nickname.trim()) : await joinGroup(code, nickname.trim());
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMode("none");
    setName("");
    setCode("");
    refresh();
  };
  const canSubmit = !busy && nickname.trim() !== "" && (mode === "make" ? name.trim() !== "" : codeFrom(code).length === 8);

  return (
    <section className="panel card friends" aria-labelledby="friends-title">
      <h2 className="label" id="friends-title">
        Dive with friends
      </h2>
      {groups.length === 0 && mode === "none" && (
        <p className="card-text">Race friends or family on the daily dive: make a private group and send its link, or join one with a code.</p>
      )}
      {groups.map((g) => (
        <GroupCard key={g.code} membership={g} today={today} onLeft={refresh} />
      ))}
      {mode === "none" ? (
        groups.length < MAX_GROUPS && (
          <div className="group-actions">
            <button type="button" className="px-btn px-btn-ghost" onClick={() => setMode("make")}>
              Make a group
            </button>
            <button type="button" className="px-btn px-btn-ghost" onClick={() => setMode("join")}>
              Join with a code
            </button>
          </div>
        )
      ) : (
        <form
          className="group-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit) void submit();
          }}
        >
          {mode === "make" ? (
            <label className="field">
              <span className="field-label">Group name</span>
              <input
                className="px-input"
                value={name}
                maxLength={GROUP_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="Family, class, masjid…"
                dir="auto"
              />
            </label>
          ) : (
            <label className="field">
              <span className="field-label">Invite code or link</span>
              <input className="px-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD2345" autoCapitalize="characters" />
            </label>
          )}
          <label className="field">
            <span className="field-label">Your nickname in the group</span>
            <input className="px-input" value={nickname} maxLength={NICKNAME_MAX} onChange={(e) => setNickname(e.target.value)} dir="auto" />
          </label>
          {error && (
            <p className="card-note group-error" role="alert">
              {error}
            </p>
          )}
          <div className="group-actions">
            <button type="submit" className="px-btn" disabled={!canSubmit}>
              {mode === "make" ? "Make the group" : "Join"}
            </button>
            <button
              type="button"
              className="px-btn px-btn-ghost"
              onClick={() => {
                setMode("none");
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <p className="card-note">
        Only daily dives count. Your nickname and daily totals are seen by everyone with the group&rsquo;s code; leaving deletes them.
      </p>
    </section>
  );
}

/** After a daily dive: posts its total to your groups (once each) and shows their boards. */
export function FriendsBoards({ dive, points, send }: { dive: number; points: number; send: boolean }) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  useEffect(() => {
    let live = true;
    const groups = loadGroups();
    if (!groups.length) {
      queueMicrotask(() => live && setBoards([]));
      return;
    }
    void (async () => {
      const posted = send ? await postDailyScore(dive, points) : [];
      const rest = await Promise.all(
        loadGroups()
          .filter((g) => !posted.some((b) => b.code === g.code))
          .map((g) => fetchBoard(g, dive)),
      );
      if (live) setBoards([...posted, ...rest.filter((b): b is Board => b !== null)]);
    })();
    return () => {
      live = false;
    };
  }, [dive, points, send]);
  if (!boards || boards.length === 0) return null;
  return (
    <section className="panel card friends" aria-labelledby="friends-boards-title">
      <h2 className="label" id="friends-boards-title">
        Your groups on Dive #{dive}
      </h2>
      {boards.map((b) => (
        <div key={b.code} className="group">
          <p className="group-head">
            <strong>
              <bdi>{b.name}</bdi>
            </strong>
          </p>
          <BoardTable board={b} />
        </div>
      ))}
    </section>
  );
}
