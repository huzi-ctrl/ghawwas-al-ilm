// The backup answer checkers, asked only when the main checker (gemini.ts or verifier.ts) could
// not be reached: busy, too slow or refused. All free, as the owners want no cost:
//   1. Cloudflare Workers AI (binding AI, no key). 10,000 neurons a day are free and one check takes at
//      most about 220, so BACKUP_DAILY_LIMIT keeps it inside that.
//   2. Groq (secret GROQ_API_KEY). Its free plan, without a card, refuses calls past its limit.
//   3. OpenRouter (secret OPENROUTER_API_KEY). Only its ":free" models are ever asked.
// A backup without its binding or key is skipped. Same instructions and checks on the reply.

import type { Question } from "../src/lib/questions";
import { buildUserMessage, extractJson, systemPrompt, verdictFromJson, type Verdict, type Verifier } from "./verifier";

/** The part of the Workers AI binding used here. */
export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export interface Message {
  role: "system" | "user";
  content: string;
}

export interface Backup {
  /** Who runs it, as the privacy sheet names it. */
  name: string;
  model: string;
  /** The provider's reply, in either shape readBackupVerdict knows. */
  ask(messages: Message[], signal: AbortSignal): Promise<unknown>;
}

export const BACKUP_DEFAULT_MODEL = "@cf/openai/gpt-oss-120b";
export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";
/** The second is asked by OpenRouter itself if the first is down. */
export const OPENROUTER_DEFAULT_MODELS = "nvidia/nemotron-3-ultra-550b-a55b:free,z-ai/glm-5.3:free";
export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
/** The main checker's time when there is a backup. With BACKUP_TIMEOUT_MS it stays below the game's own wait. */
export const MAIN_TIMEOUT_MS = 12_000;
/** The time all the backups have together. */
export const BACKUP_TIMEOUT_MS = 10_000;
/** A backup that has not answered by now is joined by the next one; the first to answer counts. */
export const NEXT_BACKUP_MS = 3_000;
const MAX_TOKENS = 2048;
/** Most reply text searched for the verdict's JSON object. */
const MAX_TEXT = 8_000;

export function cloudflareBackup(ai: AiBinding, model: string | undefined, allow: () => Promise<boolean>): Backup {
  const name = model || BACKUP_DEFAULT_MODEL;
  return {
    name: "Cloudflare",
    model: name,
    async ask(messages) {
      if (!(await allow())) throw new Error("daily limit reached");
      return ai.run(name, { messages, max_tokens: MAX_TOKENS });
    },
  };
}

async function chat(doFetch: typeof fetch, url: string, key: string, body: Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
  const response = await doFetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({ max_tokens: MAX_TOKENS, ...body }),
    signal,
  });
  if (!response.ok) throw new Error(`${response.status}: ${(await response.text().catch(() => "")).slice(0, 160)}`);
  return response.json();
}

export function groqBackup(key: string, model: string | undefined, doFetch: typeof fetch): Backup {
  const name = model || GROQ_DEFAULT_MODEL;
  return { name: "Groq", model: name, ask: (messages, signal) => chat(doFetch, GROQ_URL, key, { model: name, messages }, signal) };
}

/** Null if no free model is named: a paid model must never be asked. */
export function openRouterBackup(key: string, models: string | undefined, doFetch: typeof fetch): Backup | null {
  const free = (models || OPENROUTER_DEFAULT_MODELS).split(",").map((m) => m.trim()).filter((m) => m.endsWith(":free"));
  if (!free.length) return null;
  return { name: "OpenRouter", model: free[0], ask: (messages, signal) => chat(doFetch, OPENROUTER_URL, key, { models: free, messages }, signal) };
}

interface AiReply {
  response?: unknown;
  choices?: { message?: { content?: unknown } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** Turns a backup's reply into a checked verdict; fails if there is none in it. */
export function readBackupVerdict(value: unknown, model: string): Verdict {
  const reply = (value && typeof value === "object" ? value : {}) as AiReply;
  const said = reply.choices?.[0]?.message?.content ?? reply.response;
  const raw =
    typeof said === "string"
      ? extractJson(said.slice(0, MAX_TEXT))
      : said && typeof said === "object" && !Array.isArray(said)
        ? (said as Record<string, unknown>)
        : null;
  if (typeof raw?.verdict !== "string") throw new Error("no usable verdict");
  const usage = { searches: 0, inputTokens: reply.usage?.prompt_tokens ?? 0, outputTokens: reply.usage?.completion_tokens ?? 0 };
  return verdictFromJson(raw, [], usage, model, false);
}

/**
 * Asks the backups in order: the next one starts when the one before fails, or has not answered in
 * `nextMs`. The first verdict counts, "uncertain" included: another model is not asked in the hope of
 * a surer one. Null if none answered in time.
 */
export function askBackups(backups: Backup[], messages: Message[], timeoutMs = BACKUP_TIMEOUT_MS, nextMs = NEXT_BACKUP_MS): Promise<Verdict | null> {
  return new Promise((resolve) => {
    const stop = new AbortController();
    let asked = 0;
    let failed = 0;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (verdict: Verdict | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(limit);
      stop.abort();
      resolve(verdict);
    };
    const limit = setTimeout(() => finish(null), timeoutMs);
    const next = () => {
      clearTimeout(timer);
      if (done || asked >= backups.length) return;
      const backup = backups[asked++];
      if (asked < backups.length) timer = setTimeout(next, nextMs);
      const mine = asked;
      Promise.resolve()
        .then(() => backup.ask(messages, stop.signal))
        .then((reply) => finish(readBackupVerdict(reply, backup.model)))
        .catch((error: unknown) => {
          if (done) return;
          console.warn(`backup checker ${backup.name} failed:`, error instanceof Error ? error.message : String(error));
          if (++failed === backups.length) finish(null);
          else if (mine === asked) next();
        });
    };
    if (backups.length) next();
    else finish(null);
  });
}

/**
 * The main checker, with the backups behind it. A backup's verdict counts only if it is sure;
 * otherwise the main checker's own failure stands, so the answer is saved and the main checker is
 * asked again within the hour (recheckPending).
 */
export function withBackup(main: Verifier, backups: Backup[], timeoutMs?: number, nextMs?: number): Verifier {
  return {
    ...main,
    backup: backups.map((b) => b.name).join(", "),
    async check(question: Question, input: string) {
      try {
        return await main.check(question, input);
      } catch (error) {
        const messages: Message[] = [
          { role: "system", content: systemPrompt(false) },
          { role: "user", content: buildUserMessage(question, input) },
        ];
        const verdict = await askBackups(backups, messages, timeoutMs, nextMs);
        console.warn(JSON.stringify({ checker: "backup", model: verdict?.model ?? null, verdict: verdict?.verdict ?? null, main: String(error).slice(0, 160) }));
        if (verdict && verdict.verdict !== "uncertain") return { ...verdict, backup: true };
        throw error;
      }
    },
  };
}
