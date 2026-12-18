// Friends' groups on this device: which groups the player is in (with the secret that proves
// it, kept only here), and the calls to the server (worker/groups.ts). Only daily dives count.

import { callApi } from "./remote";
import { GROUPS_KEY } from "./storage";

export interface Membership {
  code: string;
  name: string;
  nickname: string;
  /** Proves membership to the server; never shown and never sent anywhere else. */
  secret: string;
  /** Daily dives already posted to this group. */
  sent: number[];
}

export interface BoardMember {
  nickname: string;
  points: number | null;
  week: number;
  you?: boolean;
}

export interface Board {
  code: string;
  name: string;
  dive: number;
  members: BoardMember[];
}

export const MAX_GROUPS = 10;
export const NICKNAME_MAX = 20;
export const GROUP_NAME_MAX = 30;

const isString = (v: unknown): v is string => typeof v === "string";

export function loadGroups(): Membership[] {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(GROUPS_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((m) => m && isString(m.code) && isString(m.name) && isString(m.nickname) && isString(m.secret))
      .map((m) => ({
        code: m.code,
        name: m.name,
        nickname: m.nickname,
        secret: m.secret,
        sent: Array.isArray(m.sent) ? m.sent.filter((n: unknown) => Number.isInteger(n)).slice(-60) : [],
      }))
      .slice(0, MAX_GROUPS);
  } catch {
    return [];
  }
}

export function saveGroups(groups: readonly Membership[]): void {
  try {
    globalThis.localStorage?.setItem(GROUPS_KEY, JSON.stringify(groups.slice(0, MAX_GROUPS)));
  } catch {
    // Storage full or blocked: the group is still joined on the server for this visit.
  }
}

/** An invite code as typed or pasted (a whole invite link works too). */
export function codeFrom(text: string): string {
  const fromLink = /[?&]group=([A-Za-z0-9-]+)/.exec(text);
  return (fromLink ? fromLink[1] : text).toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function inviteLink(code: string, origin = globalThis.location?.origin ?? "https://ghawwas-al-ilm.co.uk"): string {
  return `${origin}/?group=${code}`;
}

type Joined = { code: string; name: string; nickname: string; secret: string };
/** `code` is the server's error code ("offline" when it could not be reached), for a message in the player's language. */
export type GroupResult = { ok: true; membership: Membership } | { ok: false; message: string; code: string | null };

function failure(status: number, message: string | null, code: string | null = null): { ok: false; message: string; code: string | null } {
  if (status === 0) return { ok: false, message: "Couldn't reach the server. Check your connection and try again.", code: "offline" };
  return { ok: false, message: message ?? "That didn't work. Try again later.", code };
}

function remember(joined: Joined): Membership {
  const membership: Membership = { ...joined, sent: [] };
  saveGroups([membership, ...loadGroups().filter((g) => g.code !== joined.code)]);
  return membership;
}

export async function makeGroup(name: string, nickname: string): Promise<GroupResult> {
  const { status, body, message, error } = await callApi<Joined>("/groups", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, nickname }),
  });
  return body ? { ok: true, membership: remember(body) } : failure(status, message, error ?? null);
}

export async function joinGroup(code: string, nickname: string): Promise<GroupResult> {
  const { status, body, message, error } = await callApi<Joined>(`/groups/${encodeURIComponent(codeFrom(code))}/join`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nickname }),
  });
  return body ? { ok: true, membership: remember(body) } : failure(status, message, error ?? null);
}

/** Leaves on the server, then forgets the group here (also when the server has already forgotten it). */
export async function leaveGroup(membership: Membership): Promise<boolean> {
  const { status } = await callApi(`/groups/${membership.code}/leave`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ secret: membership.secret }),
  });
  if (status === 0 || status >= 500) return false;
  saveGroups(loadGroups().filter((g) => g.code !== membership.code));
  return true;
}

export async function fetchBoard(membership: Membership, dive: number): Promise<Board | null> {
  const { body } = await callApi<Board>(`/groups/${membership.code}?dive=${dive}`, { headers: { "x-group-secret": membership.secret } });
  return body && Array.isArray(body.members) ? body : null;
}

/**
 * Posts a finished daily dive's total to every group the player is in, once per group, and
 * returns the boards that came back. A group the server no longer has is forgotten.
 */
export async function postDailyScore(dive: number, points: number): Promise<Board[]> {
  const boards: Board[] = [];
  for (const group of loadGroups()) {
    if (group.sent.includes(dive)) continue;
    const { status, body } = await callApi<Board>(`/groups/${group.code}/score`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: group.secret, dive, points }),
    });
    if (status === 404 && !body) {
      // Either the group is gone or the dive is not open; only the first is for good.
      const check = await callApi(`/groups/${group.code}`);
      if (check.status === 404) saveGroups(loadGroups().filter((g) => g.code !== group.code));
      continue;
    }
    if (body || status === 400 || status === 403 || status === 409) {
      saveGroups(loadGroups().map((g) => (g.code === group.code ? { ...g, sent: [...g.sent, dive].slice(-60) } : g)));
    }
    if (body && Array.isArray(body.members)) boards.push(body);
  }
  return boards;
}
