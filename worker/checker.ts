// Picks the answer checker from the Worker's settings: Gemini (worker/gemini.ts) or Claude
// (worker/verifier.ts), or none; with the AI binding, a backup on Cloudflare's Workers AI behind it
// (worker/backup.ts), and Gemini's calls sent from the EU (worker/relay.ts).

import { reserveCheck, type Env } from "./api";
import { MAIN_TIMEOUT_MS, withBackup } from "./backup";
import { geminiVerifier } from "./gemini";
import { utcDay } from "./db";
import { relayFetch } from "./relayFetch";
import { anthropicVerifier, type Verifier } from "./verifier";

/** The answer checker the settings ask for, or null when it is off or has no key. */
export function chooseVerifier(env: Env): Verifier | null {
  if (env.CHECKER_ENABLED === "false") return null;
  const { AI: ai } = env;
  const limit = Number(env.BACKUP_DAILY_LIMIT ?? 40) || 0;
  const main = mainVerifier(env, ai && limit > 0 ? MAIN_TIMEOUT_MS : undefined);
  if (!main || !ai || limit <= 0) return main;
  return withBackup(main, { ai, model: env.BACKUP_MODEL }, () => reserveCheck(env.DB, `backup:${utcDay(new Date())}`, limit));
}

function mainVerifier(env: Env, timeoutMs: number | undefined): Verifier | null {
  const wantClaude = env.CHECKER_PROVIDER === "anthropic" || (!env.GEMINI_API_KEY && env.CHECKER_PROVIDER !== "gemini");
  if (!wantClaude && env.GEMINI_API_KEY) {
    return geminiVerifier({
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL || undefined,
      fallbackModel: env.GEMINI_FALLBACK_MODEL,
      search: env.CHECKER_SEARCH === "true",
      apiUrl: env.GEMINI_API_URL || undefined,
      timeoutMs,
      fetch: env.CHECKER_RELAY ? relayFetch(env.CHECKER_RELAY) : undefined,
    });
  }
  if (wantClaude && env.ANTHROPIC_API_KEY) {
    return anthropicVerifier({
      apiKey: env.ANTHROPIC_API_KEY,
      apiUrl: env.CHECKER_API_URL || undefined,
      model: env.CHECKER_MODEL,
      effort: env.CHECKER_EFFORT || undefined,
      timeoutMs,
    });
  }
  return null;
}

