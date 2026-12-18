// The player's side of a live room (worker/room.ts, src/lib/room.ts): making a room, and staying
// connected to one over a WebSocket, coming back by itself after a dropped connection.

import { useCallback, useEffect, useRef, useState } from "react";
import { callApi } from "./remote";
import type { RoomView } from "./room";

const KEY_STORE = "ghawwas.room-key.v1";
const NAME_STORE = "ghawwas.room-name.v1";

/** A random secret kept on this device: the player's seat in any room (the server keeps only a hash). */
export function roomKey(): string {
  try {
    const saved = localStorage.getItem(KEY_STORE);
    if (saved && saved.length >= 16) return saved;
    const key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(KEY_STORE, key);
    return key;
  } catch {
    return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
}

export function savedRoomName(): string {
  try {
    return localStorage.getItem(NAME_STORE) ?? "";
  } catch {
    return "";
  }
}

export function saveRoomName(name: string): void {
  try {
    localStorage.setItem(NAME_STORE, name);
  } catch {
    // Not kept: asked again next time.
  }
}

/** Room codes: four letters (no I or O). */
export function cleanRoomCode(text: string): string | null {
  const match = /([A-HJ-NP-Z]{4})\s*$/i.exec(text.trim());
  return match ? match[1].toUpperCase() : null;
}

/** Makes a private room; its code, or an error code ("offline", "too_many_rooms", …). */
export async function makeRoom(easy: boolean): Promise<{ code: string } | { error: string }> {
  const { body, error, status } = await callApi<{ code: string }>("/rooms", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ easy }),
  });
  if (body?.code) return { code: body.code };
  return { error: status === 0 ? "offline" : (error ?? "other") };
}

export type RoomStatus = "connecting" | "open" | "reconnecting" | "gone";

/** How often what is being typed is sent to the others, at most. */
export const TYPING_EVERY_MS = 150;

/** A live connection to room `code` as `name`. */
export function useRoom(code: string | null, name: string) {
  const [view, setView] = useState<RoomView | null>(null);
  const [easy, setEasy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<RoomStatus>("connecting");
  /** Server clock minus device clock, in ms. */
  const [offsetMs, setOffsetMs] = useState(0);
  /** What the diver whose turn it is has typed so far (live, as they type). */
  const [typing, setTyping] = useState<{ playerId: string; text: string } | null>(null);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!code || !name) return;
    let live = true;
    let opened = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/rooms/${code}/live`);
      socket.current = ws;
      ws.onopen = () => {
        opened = true;
        tries = 0;
        setStatus("open");
        ws.send(JSON.stringify({ type: "hello", key: roomKey(), name }));
      };
      ws.onmessage = (event) => {
        let message: { type?: string; room?: RoomView; error?: string; easy?: boolean; now?: number; playerId?: string; text?: string };
        try {
          message = JSON.parse(String(event.data));
        } catch {
          return;
        }
        if (message.type === "typing" && typeof message.playerId === "string") {
          setTyping({ playerId: message.playerId, text: String(message.text ?? "") });
        } else if (message.type === "state" && message.room) {
          // A move ends what was being typed (the answer was sent, or the turn passed).
          setTyping(null);
          setView(message.room);
          setEasy(message.easy === true);
          if (typeof message.now === "number") setOffsetMs(message.now - Date.now());
          setError(null);
        } else if (message.type === "error" && message.error) {
          setError(message.error);
        }
      };
      ws.onclose = () => {
        if (!live) return;
        // Never got in: the room does not exist (or has been forgotten).
        if (!opened && tries >= 2) {
          setStatus("gone");
          setError("no_room");
          return;
        }
        setStatus("reconnecting");
        timer = setTimeout(connect, Math.min(10_000, 800 * 2 ** tries++));
      };
    };
    connect();
    return () => {
      live = false;
      clearTimeout(timer);
      socket.current?.close();
      socket.current = null;
    };
  }, [code, name]);

  const send = useCallback((message: { type: "start" } | { type: "rematch" } | { type: "answer"; text: string } | { type: "typing"; text: string }) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
  }, []);

  // What this player types on their turn goes to the others at most every TYPING_EVERY_MS, and
  // always once more when they pause, so the others see the latest text.
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingLast = useRef(0);
  const sendTyping = useCallback(
    (text: string) => {
      if (typingTimer.current) clearTimeout(typingTimer.current);
      const wait = Math.max(0, TYPING_EVERY_MS - (Date.now() - typingLast.current));
      typingTimer.current = setTimeout(() => {
        typingLast.current = Date.now();
        send({ type: "typing", text });
      }, wait);
    },
    [send]
  );

  return { view, easy, error, status, offsetMs, typing, send, sendTyping };
}
