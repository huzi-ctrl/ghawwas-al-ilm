// Cloudflare Worker for Ghawwas al-Ilm: serves the game's static files and answers /api/*.
// Configuration is in wrangler.jsonc; secrets (ANTHROPIC_API_KEY, ADMIN_TOKEN, HASH_SALT)
// are set with `npx wrangler secret put …` and never appear in the game's code.

import type { Question } from "../src/lib/questions";
import { handleApi, type Env } from "./api";
import { anthropicVerifier } from "./verifier";

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv extends Env {
  ASSETS: AssetsBinding;
}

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
    const checkerOn = !!env.ANTHROPIC_API_KEY && env.CHECKER_ENABLED !== "false";
    return handleApi(request, env, {
      now: () => new Date(),
      loadQuestion: (id) => loadQuestion(env, url.origin, id),
      verifier: checkerOn
        ? anthropicVerifier({
            apiKey: env.ANTHROPIC_API_KEY!,
            apiUrl: env.CHECKER_API_URL || undefined,
            model: env.CHECKER_MODEL,
            effort: env.CHECKER_EFFORT || undefined,
          })
        : null,
    });
  },
};

export default worker;
