"use client";

import { createContext, useContext } from "react";

/** The game's screens. In Next.js each is a route; the standalone build swaps them in place. */
export type Screen = "home" | "game" | "results" | "room";

export const SCREEN_PATHS: Record<Screen, string> = { home: "/", game: "/game", results: "/results", room: "/room" };

const NavContext = createContext<(screen: Screen) => void>(() => {});

export const NavProvider = NavContext.Provider;

/** Returns a function that moves to another screen. */
export function useGo(): (screen: Screen) => void {
  return useContext(NavContext);
}
