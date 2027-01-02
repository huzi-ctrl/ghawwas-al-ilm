// Cloudflare Worker for Ghawwas al-Ilm: serves the game's static files and answers /api/*.
// Configuration is in wrangler.jsonc; secrets (GEMINI_API_KEY or ANTHROPIC_API_KEY, ADMIN_TOKEN, HASH_SALT)
// are set with `npx wrangler secret put …` and never appear in the game's code.

import type { Question } from "../src/lib/questions";
import { clearOldCounts, handleApi, recheckPending, type Env } from "./api";
import { forwardAddresses, forwardEmail, type IncomingEmail } from "./mail";
import { chooseVerifier, countryOf } from "./checker";
import { buildMime, formatSummary, gatherSummary } from "./summary";
import { diveNumberAt } from "../src/lib/dailyDeal";

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv extends Env {
  ASSETS: AssetsBinding;
  /** Comma-separated addresses that mail to the site's own addresses is forwarded to (secret). */
  MAIL_FORWARD_TO?: string;
  /** Email Routing's send_email binding, for the owners' daily summary. */
  MAILER?: { send(message: unknown): Promise<void> };
  /** "off" stops the daily summary email. */
  SUMMARY_EMAIL?: string;
}

/** The owners' daily summary (worker/summary.ts), to every address in MAIL_FORWARD_TO. */
async function sendDailySummary(env: WorkerEnv, now: Date): Promise<void> {
  if (env.SUMMARY_EMAIL === "off" || !env.MAILER) return;
  const to = forwardAddresses(env.MAIL_FORWARD_TO);
  if (!to.length) return;
  const { EmailMessage } = await import("cloudflare:email");
  const summary = await gatherSummary(env.DB, now, diveNumberAt(now.getTime()));
  const { subject, text } = formatSummary(summary);
  const from = "summary@ghawwas-al-ilm.co.uk";
  for (const address of to) {
    try {
      const raw = buildMime(from, address, subject, text, now, crypto.randomUUID());
      await env.MAILER.send(new EmailMessage(from, address, raw));
    } catch (error) {
      console.error("daily summary not sent:", error instanceof Error ? error.message : String(error));
    }
  }
}

/** The evening trigger in wrangler.jsonc; the other trigger is hourly rechecks only. */
const SUMMARY_CRON = "0 20 * * *";

// Parsed questions are kept between requests on the same worker instance.
const questionCache = new Map<string, Question | null>();

async function loadQuestion(env: WorkerEnv, origin: string, id: string): Promise<Question | null> {
  if (questionCache.has(id)) return questionCache.get(id) ?? null;
  const response = await env.ASSETS.fetch(new Request(`${origin}/q/${id}.json`));
  const question = response.ok ? ((await response.json()) as Question) : null;
  if (questionCache.size > 400) questionCache.clear();
  questionCache.set(id, question);
  return question;
}

const worker = {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    return handleApi(request, env, {
      now: () => new Date(),
      loadQuestion: (id) => loadQuestion(env, url.origin, id),
      verifier: chooseVerifier(env, countryOf(request)),
    });
  },

  // wrangler.jsonc "triggers": every hour, answers that wait only because of a checker glitch are
  // checked again; each evening the owners' daily summary email follows that hour's rechecks.
  async scheduled(event: { cron?: string }, env: WorkerEnv): Promise<void> {
    const origin = "https://ghawwas-al-ilm.co.uk";
    await clearOldCounts(env, new Date()).catch((error: unknown) => console.error("old counts not cleared:", error instanceof Error ? error.message : String(error)));
    const result = await recheckPending(env, {
      now: () => new Date(),
      loadQuestion: (id) => loadQuestion(env, origin, id),
      verifier: chooseVerifier(env),
    }).catch((error: unknown) => {
      // The summary email must still go out.
      console.error("rechecks failed:", error instanceof Error ? error.message : String(error));
      return { checked: 0, decided: 0 };
    });
    if (result.checked) console.log(JSON.stringify({ recheck: result }));
    if (event.cron === SUMMARY_CRON) await sendDailySummary(env, new Date());
  },

  // Mail to privacy@ (Email Routing → "Send to a Worker"), forwarded to MAIL_FORWARD_TO.
  async email(message: IncomingEmail, env: WorkerEnv): Promise<void> {
    await forwardEmail(message, env.MAIL_FORWARD_TO);
  },
};

export default worker;

// Live multiplayer rooms (one Durable Object per room code; binding ROOMS in wrangler.jsonc).
export { DiveRoom } from "./room";
// The answer checker's calls to Google, sent from the EU (binding CHECKER_RELAY).
export { CheckerRelay } from "./relay";
