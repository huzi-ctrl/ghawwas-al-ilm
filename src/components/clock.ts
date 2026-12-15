"use client";

// Clock readings for rendering, as external stores: the server (and the first render
// in the browser) sees 0, meaning "not known yet", so pages prerender without a date.

import { useSyncExternalStore } from "react";
import { diveNumberFor } from "@/lib/daily";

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
const dayStore = intervalStore(1000, () => diveNumberFor(new Date()));

/** The current time, updated every second (0 before the page has hydrated). */
export function useNow(): number {
  return useSyncExternalStore(secondStore.subscribe, secondStore.getSnapshot, secondStore.getServerSnapshot);
}

/** Today's daily dive number by the local calendar (0 before the page has hydrated). */
export function useTodayDiveNumber(): number {
  return useSyncExternalStore(dayStore.subscribe, dayStore.getSnapshot, dayStore.getServerSnapshot);
}
