"use client";

// Clock readings for rendering, as external stores: the server (and the first render
// in the browser) sees 0, meaning "not known yet", so pages prerender without a date.

import { useSyncExternalStore } from "react";
import { UNKNOWN_TODAY, type TodayInfo } from "@/lib/daily";

function intervalStore(periodMs: number, read: () => number) {
  let value = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  const listeners = new Set<() => void>();
  const update = () => {
    const next = read();
    if (next !== value) {
      value = next;
      listeners.forEach((l) => l());
    }
  };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (!timer) {
        timer = setInterval(update, periodMs);
        document.addEventListener("visibilitychange", update);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && timer) {
          clearInterval(timer);
          timer = null;
          document.removeEventListener("visibilitychange", update);
        }
      };
    },
    getSnapshot() {
      if (value === 0) value = read();
      return value;
    },
    getServerSnapshot() {
      return 0;
    },
  };
}

const secondStore = intervalStore(1000, () => Math.floor(Date.now() / 1000) * 1000);

// Today's dive: set by GameProvider from the server (GET /api/today), or from the device
// clock in the copy of the game that has no server. Unknown (dive 0) until then.
let todayValue: TodayInfo = UNKNOWN_TODAY;
const todayListeners = new Set<() => void>();
const todayStore = {
  subscribe(listener: () => void) {
    todayListeners.add(listener);
    return () => todayListeners.delete(listener);
  },
  getSnapshot: () => todayValue,
  getServerSnapshot: () => UNKNOWN_TODAY,
};

export function setToday(next: TodayInfo): void {
  if (next.dive === todayValue.dive && next.nextAt === todayValue.nextAt && next.source === todayValue.source) return;
  todayValue = next;
  todayListeners.forEach((l) => l());
}

/** The current time, updated every second (0 before the page has hydrated). */
export function useNow(): number {
  return useSyncExternalStore(secondStore.subscribe, secondStore.getSnapshot, secondStore.getServerSnapshot);
}

/** Today's dive as the game knows it (dive 0 until the server, or the device, has said). */
export function useToday(): TodayInfo {
  return useSyncExternalStore(todayStore.subscribe, todayStore.getSnapshot, todayStore.getServerSnapshot);
}

/** Today's daily dive number (0 until known). */
export function useTodayDiveNumber(): number {
  return useToday().dive;
}
