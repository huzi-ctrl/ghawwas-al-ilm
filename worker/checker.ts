// Picks the answer checker from the Worker's settings: Gemini (worker/gemini.ts) or Claude
// (worker/verifier.ts), or none, with the free backups behind it (worker/backup.ts).
// Calls to other companies are sent from the EU (worker/relay.ts).

import { reserveCheck, type Env } from "./api";
import { cloudflareBackup, groqBackup, MAIN_TIMEOUT_MS, openRouterBackup, withBackup, type Backup } from "./backup";
import { GEMINI_SERVICE, geminiVerifier } from "./gemini";
import { utcDay } from "./db";
import { relayFetch } from "./relayFetch";
import { anthropicVerifier, type Verifier } from "./verifier";

/**
 * Places Google does not offer Gemini in, and may not be asked for (its terms, and its list of
 * available regions, read 31 December 2026; only places likely to have players are here). Players there
 * are answered by the backups instead.
 */
const NO_GEMINI = new Set(["AF", "CN", "HK", "IR", "RU", "SY"]);

/** The answer checker the settings ask for, or null when it is off or has no key. `country` is the player's, if known. */
export function chooseVerifier(env: Env, country?: string): Verifier | null {
  if (env.CHECKER_ENABLED === "false") return null;
  const backups = chooseBackups(env);
  const main = mainVerifier(env, backups.length ? MAIN_TIMEOUT_MS : undefined);
  if (!main || !backups.length) return main;
  if (main.service === GEMINI_SERVICE && country && NO_GEMINI.has(country)) {
    return withBackup({ ...main, check: () => Promise.reject(new Error(`Gemini is not offered in ${country}`)) }, backups);
  }
  return withBackup(main, backups);
}

function chooseBackups(env: Env): Backup[] {
  const send: typeof fetch = env.CHECKER_RELAY ? relayFetch(env.CHECKER_RELAY) : (input, init) => fetch(input, init);
  const limit = Number(env.BACKUP_DAILY_LIMIT ?? 40) || 0;
  return [
    env.AI && limit > 0 ? cloudflareBackup(env.AI, env.BACKUP_MODEL, () => reserveCheck(env.DB, `backup:${utcDay(new Date())}`, limit)) : null,
    env.GROQ_API_KEY ? groqBackup(env.GROQ_API_KEY, env.GROQ_MODEL, send) : null,
    env.OPENROUTER_API_KEY ? openRouterBackup(env.OPENROUTER_API_KEY, env.OPENROUTER_MODELS, send) : null,
  ].filter((b): b is Backup => b !== null);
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


/** The player's country, as Cloudflare tells it with the request. Used for this check only, never stored with it. */
export function countryOf(request: Request): string | undefined {
  return (request as Request & { cf?: { country?: string } }).cf?.country;
}
