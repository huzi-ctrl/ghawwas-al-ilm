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
import { useT } from "@/i18n";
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

/** The member with the most points in the daily dives since Monday (ties share it), or null. */
export function weeksBest(board: Board): { names: string[]; week: number } | null {
  const top = Math.max(0, ...board.members.map((m) => m.week));
  if (top === 0) return null;
  return { names: board.members.filter((m) => m.week === top).map((m) => m.nickname), week: top };
}

function BoardTable({ board }: { board: Board }) {
  const t = useT();
  if (!board.members.length) return null;
  const best = weeksBest(board);
  return (
    <>
      {best && (
        <p className="board-best">
          <span aria-hidden>🏅</span> {t.weeksBest(<bdi>{best.names.join(" & ")}</bdi>, best.week)}
        </p>
      )}
      <ol className="board">
        {board.members.map((m, i) => (
          <li key={m.nickname} className="board-row" data-you={m.you || undefined}>
            <span className="board-place">{m.points === null ? "–" : i + 1}</span>
            <span className="board-name">
              <bdi>{m.nickname}</bdi>
              {m.you && <span className="board-you"> {t.boardYou}</span>}
            </span>
            <span className="board-points">{m.points === null ? t.notYet : t.pts(m.points)}</span>
            <span className="board-week" title={t.weekSinceMonday}>
              {t.weekPoints(m.week)}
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
  const t = useT();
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
        <span className="group-code">{t.groupCode(membership.code)}</span>
      </p>
      {board ? <BoardTable board={board} /> : <p className="card-note">{t.loadingBoard}</p>}
      <div className="group-actions">
        <button type="button" className="px-btn px-btn-ghost" onClick={copy}>
          {copied ? t.linkCopied : t.copyInviteLink}
        </button>
        <button
          type="button"
          className="px-btn px-btn-ghost"
          disabled={leaving}
          onClick={async () => {
            if (!window.confirm(t.leaveGroupConfirm(membership.name))) return;
            setLeaving(true);
            if (await leaveGroup(membership)) onLeft();
            setLeaving(false);
          }}
        >
          {t.leave}
        </button>
      </div>
    </div>
  );
}

/**
 * The home screen's card: your groups and today's boards, or a way to make or join one.
 * On a daily dive's results (`onJoined` set) it is offered only to players without a group,
 * and tells the results to post this dive's total to the new group.
 */
export function FriendsCard({ onJoined }: { onJoined?: () => void } = {}) {
  const onResults = onJoined !== undefined;
  const { today, api } = useGame();
  const [groups, setGroups] = useState<Membership[]>([]);
  const [mode, setMode] = useState<"none" | "make" | "join">("none");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  useEffect(() => {
    // Read once on arrival: this device's groups, and an invite link's code (home screen only).
    const invited = onResults ? null : takeInviteCode();
    queueMicrotask(() => {
      setGroups(loadGroups());
      if (invited) {
        setCode(invited);
        setMode("join");
        document.getElementById("friends-title")?.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    });
  }, [onResults]);
  const refresh = useCallback(() => setGroups(loadGroups()), []);

  if (!api) return null;
  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = mode === "make" ? await makeGroup(name.trim(), nickname.trim()) : await joinGroup(code, nickname.trim());
    setBusy(false);
    if (!result.ok) {
      setError((result.code && t.groupErrors[result.code]) || (t.lang === "en" ? result.message : t.groupErrors.other));
      return;
    }
    setMode("none");
    setName("");
    setCode("");
    refresh();
    onJoined?.();
  };
  const canSubmit = !busy && nickname.trim() !== "" && (mode === "make" ? name.trim() !== "" : codeFrom(code).length === 8);

  return (
    <section className="panel card friends" aria-labelledby="friends-title">
      <h2 className="label" id="friends-title">
        {t.diveWithFriends}
      </h2>
      {groups.length === 0 && mode === "none" && <p className="card-text">{t.friendsIntro}</p>}
      {groups.map((g) => (
        <GroupCard key={g.code} membership={g} today={today} onLeft={refresh} />
      ))}
      {mode === "none" ? (
        groups.length < MAX_GROUPS && (
          <div className="group-actions">
            <button type="button" className="px-btn px-btn-ghost" onClick={() => setMode("make")}>
              {t.makeAGroup}
            </button>
            <button type="button" className="px-btn px-btn-ghost" onClick={() => setMode("join")}>
              {t.joinWithCode}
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
              <span className="field-label">{t.groupName}</span>
              <input
                className="px-input"
                value={name}
                maxLength={GROUP_NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.groupNamePlaceholder}
                dir="auto"
              />
            </label>
          ) : (
            <label className="field">
              <span className="field-label">{t.inviteCodeOrLink}</span>
              <input className="px-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD2345" autoCapitalize="characters" />
            </label>
          )}
          <label className="field">
            <span className="field-label">{t.yourNickname}</span>
            <input className="px-input" value={nickname} maxLength={NICKNAME_MAX} onChange={(e) => setNickname(e.target.value)} dir="auto" />
          </label>
          {error && (
            <p className="card-note group-error" role="alert">
              {error}
            </p>
          )}
          <div className="group-actions">
            <button type="submit" className="px-btn" disabled={!canSubmit}>
              {mode === "make" ? t.makeTheGroup : t.join}
            </button>
            <button
              type="button"
              className="px-btn px-btn-ghost"
              onClick={() => {
                setMode("none");
                setError(null);
              }}
            >
              {t.cancel}
            </button>
          </div>
        </form>
      )}
      <p className="card-note">{t.friendsNote}</p>
    </section>
  );
}

/** After a daily dive: posts its total to your groups (once each) and shows their boards. */
export function FriendsBoards({ dive, points, send }: { dive: number; points: number; send: boolean }) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  // Bumped when a group is made or joined from here, so this dive's total is posted to it.
  const [joined, setJoined] = useState(0);
  const t = useT();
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
  }, [dive, points, send, joined]);
  if (!boards) return null;
  // No group yet: offer one here, where comparing with friends matters most.
  if (boards.length === 0) return <FriendsCard onJoined={() => setJoined((n) => n + 1)} />;
  return (
    <section className="panel card friends" aria-labelledby="friends-boards-title">
      <h2 className="label" id="friends-boards-title">
        {t.yourGroupsOn(dive)}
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
