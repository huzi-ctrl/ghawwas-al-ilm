import { createContext } from "react";
import type { Lang } from "./messages";

/**
 * The chosen interface language on its own, so components that only need text do not re-render
 * with every tick of the game state (the dive screen updates ten times a second).
 */
export const LanguageContext = createContext<Lang>("en");
