// Picks the answer checker from the Worker's settings: Gemini (worker/gemini.ts) or Claude
// (worker/verifier.ts), or none.

import type { Env } from "./api";
import { geminiVerifier } from "./gemini";
import { anthropicVerifier, type Verifier } from "./verifier";

/** The answer checker the settings ask for, or null when it is off or has no key. */
export function chooseVerifier(env: Env): Verifier | null {
  if (env.CHECKER_ENABLED === "false") return null;
  const wantClaude = env.CHECKER_PROVIDER === "anthropic" || (!env.GEMINI_API_KEY && env.CHECKER_PROVIDER !== "gemini");
  if (!wantClaude && env.GEMINI_API_KEY) {
    return geminiVerifier({
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL || undefined,
      fallbackModel: env.GEMINI_FALLBACK_MODEL,
      search: env.CHECKER_SEARCH === "true",
      apiUrl: env.GEMINI_API_URL || undefined,
    });
  }
  if (wantClaude && env.ANTHROPIC_API_KEY) {
    return anthropicVerifier({
      apiKey: env.ANTHROPIC_API_KEY,
      apiUrl: env.CHECKER_API_URL || undefined,
      model: env.CHECKER_MODEL,
      effort: env.CHECKER_EFFORT || undefined,
    });
  }
  return null;
}

