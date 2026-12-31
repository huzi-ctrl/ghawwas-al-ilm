// The backup answer checker: an open model on Cloudflare's own Workers AI (binding AI), asked only
// when the main checker (gemini.ts or verifier.ts) could not be reached: busy, too slow or refused.
// It needs no key and has a free daily allowance (10,000 neurons; one check takes at most about 220);
// BACKUP_DAILY_LIMIT keeps it inside that, as the owners want no cost. Same instructions and checks on the reply.

import type { Question } from "../src/lib/questions";
import { buildUserMessage, extractJson, systemPrompt, verdictFromJson, type Verdict, type Verifier } from "./verifier";

/** The part of the Workers AI binding used here. */
export interface AiBinding {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

export const BACKUP_DEFAULT_MODEL = "@cf/openai/gpt-oss-120b";
/** The main checker's time when there is a backup. With BACKUP_TIMEOUT_MS it stays below the game's own wait. */
export const MAIN_TIMEOUT_MS = 12_000;
export const BACKUP_TIMEOUT_MS = 10_000;
/** Most reply text searched for the verdict's JSON object. */
const MAX_TEXT = 8_000;

interface AiReply {
  response?: unknown;
  choices?: { message?: { content?: unknown } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** Turns a Workers AI reply into a checked verdict. Models reply in one of two shapes. */
export function readBackupVerdict(value: unknown, model: string): Verdict {
  const reply = (value && typeof value === "object" ? value : {}) as AiReply;
  const said = reply.choices?.[0]?.message?.content ?? reply.response;
  const raw =
    typeof said === "string"
      ? extractJson(said.slice(0, MAX_TEXT))
      : said && typeof said === "object" && !Array.isArray(said)
        ? (said as Record<string, unknown>)
        : null;
  const usage = { searches: 0, inputTokens: reply.usage?.prompt_tokens ?? 0, outputTokens: reply.usage?.completion_tokens ?? 0 };
  return verdictFromJson(raw, [], usage, model, false);
}

export interface BackupOptions {
  ai: AiBinding;
  model?: string;
  timeoutMs?: number;
}

/** Asks the backup model; fails if it takes longer than its time limit. */
export async function askBackup(options: BackupOptions, question: Question, input: string): Promise<Verdict> {
  const model = options.model || BACKUP_DEFAULT_MODEL;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error("the backup checker took too long")), options.timeoutMs ?? BACKUP_TIMEOUT_MS);
  });
  const messages = [
    { role: "system", content: systemPrompt(false) },
    { role: "user", content: buildUserMessage(question, input) },
  ];
  try {
    return readBackupVerdict(await Promise.race([options.ai.run(model, { messages, max_tokens: 2048 }), slow]), model);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The main checker, with the backup behind it. `allow` reserves one backup check for the day.
 * The backup's verdict counts only if it is sure; otherwise the main checker's own failure stands,
 * so the answer is saved and the main checker is asked again within the hour (recheckPending).
 */
export function withBackup(main: Verifier, backup: BackupOptions, allow: () => Promise<boolean>): Verifier {
  return {
    ...main,
    backup: "Cloudflare",
    async check(question, input) {
      try {
        return await main.check(question, input);
      } catch (error) {
        try {
          if (!(await allow())) throw new Error("the backup checker's daily limit is reached");
          const verdict = await askBackup(backup, question, input);
          console.warn(JSON.stringify({ checker: "backup", verdict: verdict.verdict, main: String(error).slice(0, 160) }));
          if (verdict.verdict !== "uncertain") return { ...verdict, backup: true };
        } catch (second) {
          console.error("backup checker failed:", second instanceof Error ? second.message : String(second));
        }
        throw error;
      }
    },
  };
}
