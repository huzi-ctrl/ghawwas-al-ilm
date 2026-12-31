// The answer checker on Google's Gemini API (generateContent), as an alternative to Claude
// (verifier.ts). Same instructions, same checks on the reply, same Verdict.
//
// Google Search grounding is optional: on the Gemini API's free tier it is not available for
// Gemini 3 and newer, so it is off unless CHECKER_SEARCH is "true". Without it the model judges
// from what it knows, and only a "high" confidence "correct" is accepted; everything else waits
// for a person. With it, sources come from the request's own grounding results, never from the
// model's text, so it cannot invent a reference.

import type { Question } from "../src/lib/questions";
import { buildUserMessage, clip, extractJson, systemPrompt, uncertainVerdict, verdictFromJson, type Source, type Verdict, type Verifier } from "./verifier";

export interface GeminiOptions {
  apiKey: string;
  model?: string;
  /** Tried in turn after the main model, comma-separated; "" for none. */
  fallbackModels?: string;
  /** Let the model use Google Search (paid tier for Gemini 3 and newer). */
  search?: boolean;
  /** The API's base address; change it only to route calls through a gateway (or a test server). */
  apiUrl?: string;
  maxTokens?: number;
  /** One limit for all the tries together (default 22 s; shorter when a backup checker waits behind it). */
  timeoutMs?: number;
  /** One model's share of that: past it, the next model is asked (default 6.5 s). */
  tryTimeoutMs?: number;
  /** Pause before trying a busy model again (default 700 ms). */
  retryDelayMs?: number;
  fetch?: typeof fetch;
}

export const GEMINI_SERVICE = "Google's Gemini";
export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
/**
 * Tried in turn when the main model is busy (free-tier requests are turned away with 503 at busy times) or
 * slow. Each has its own free daily limit: about 500 for Flash-Lite and 20 for 3.5 Flash, so the best comes last.
 */
export const GEMINI_FALLBACK_MODELS = "gemini-3.1-flash-lite,gemini-3.5-flash";
/** Replies worth trying again: busy (503), rate limited (429) or a passing server error. */
const RETRYABLE = new Set([429, 500, 503]);
export const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_TIMEOUT_MS = 22_000;
const DEFAULT_TRY_TIMEOUT_MS = 6_500;
/** Most reply text searched for the verdict's JSON object. */
const MAX_TEXT = 8_000;

interface Part {
  text?: string;
  thought?: boolean;
}

export interface GeminiReply {
  candidates?: {
    content?: { parts?: Part[] };
    finishReason?: string;
    groundingMetadata?: {
      webSearchQueries?: string[];
      groundingChunks?: { web?: { uri?: string; title?: string } }[];
    };
  }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; toolUsePromptTokenCount?: number };
}

/** Finish reasons that mean the model stopped for a safety or policy rule, not because it was done. */
const DECLINED = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "LANGUAGE", "OTHER", "IMAGE_SAFETY"]);

/** Turns a generateContent reply into a checked verdict. */
export function readGeminiVerdict(reply: GeminiReply, model: string, search: boolean): Verdict {
  const candidate = reply.candidates?.[0];
  const grounding = candidate?.groundingMetadata;
  const meta = reply.usageMetadata ?? {};
  const usage = {
    searches: grounding?.webSearchQueries?.length ?? 0,
    inputTokens: (meta.promptTokenCount ?? 0) + (meta.toolUsePromptTokenCount ?? 0),
    outputTokens: (meta.candidatesTokenCount ?? 0) + (meta.thoughtsTokenCount ?? 0),
  };
  if (reply.promptFeedback?.blockReason || !candidate || DECLINED.has(candidate.finishReason ?? "")) {
    return uncertainVerdict("The answer checker declined to judge this answer: saved for a reviewer.", usage, model);
  }
  if (candidate.finishReason === "MAX_TOKENS") {
    return uncertainVerdict("The answer checker did not finish its check: saved for a reviewer.", usage, model);
  }
  const text = (candidate.content?.parts ?? [])
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("");
  const sources: Source[] = [];
  if (search) {
    for (const chunk of grounding?.groundingChunks ?? []) {
      const url = clip(chunk.web?.uri, 500);
      if (!url || !/^https:\/\//i.test(url) || sources.some((s) => s.url === url)) continue;
      sources.push({ title: clip(chunk.web?.title, 160) ?? url, url });
      if (sources.length >= 3) break;
    }
  }
  // A verdict is a few hundred characters; a runaway reply is not searched in full.
  return verdictFromJson(extractJson(text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text), sources, usage, model, search);
}

/** A verifier that calls the Gemini API, with or without Google Search. */
export function geminiVerifier(options: GeminiOptions): Verifier {
  const model = options.model || GEMINI_DEFAULT_MODEL;
  const search = !!options.search;
  const doFetch = options.fetch ?? fetch;
  const base = (options.apiUrl || GEMINI_API_URL).replace(/\/$/, "");
  return {
    service: GEMINI_SERVICE,
    searches: search,
    async check(question: Question, input: string) {
      const body = {
        systemInstruction: { parts: [{ text: systemPrompt(search) }] },
        contents: [{ role: "user", parts: [{ text: buildUserMessage(question, input) }] }],
        ...(search ? { tools: [{ google_search: {} }] } : {}),
        generationConfig: {
          maxOutputTokens: options.maxTokens ?? 1536,
          // Without tools the reply can be held to JSON; with search the prompt asks for it instead.
          ...(search ? {} : { responseMimeType: "application/json" }),
        },
      };
      // One time limit for every try, below the game's own wait (CHECK_TIMEOUT_MS), so the
      // answer can still be saved for review. A busy model is tried again once after a pause; then,
      // or as soon as a model is too slow, the fallback models are asked, once each.
      const whole = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
      const fallbacks = (options.fallbackModels ?? GEMINI_FALLBACK_MODELS).split(",").map((m) => m.trim()).filter((m) => m && m !== model);
      const tries = [model, model, ...fallbacks];
      let response: Response | null = null;
      let raw = "";
      let used = model;
      for (let i = 0; i < tries.length; i++) {
        used = tries[i];
        const last = i === tries.length - 1;
        // The last try may use all the time that is left.
        const signal = last ? whole : AbortSignal.any([whole, AbortSignal.timeout(options.tryTimeoutMs ?? DEFAULT_TRY_TIMEOUT_MS)]);
        try {
          response = await doFetch(`${base}/models/${encodeURIComponent(used)}:generateContent`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": options.apiKey },
            body: JSON.stringify(body),
            signal,
          });
          raw = await response.text();
        } catch (error) {
          if (last || whole.aborted || !signal.aborted) throw error;
          console.warn(`Gemini ${used} too slow, trying the next model`);
          while (tries[i + 1] === used) i++;
          if (i >= tries.length - 1) throw error;
          continue;
        }
        if (response.ok || !RETRYABLE.has(response.status) || last) break;
        console.warn(`Gemini ${used} ${response.status}, trying again: ${raw.slice(0, 120)}`);
        await new Promise((ok) => setTimeout(ok, options.retryDelayMs ?? 700));
      }
      if (!response!.ok) {
        throw new Error(`Gemini API ${response!.status} (${used}): ${raw.slice(0, 200)}`);
      }
      const started = Date.now();
      let reply: GeminiReply = {};
      try {
        reply = JSON.parse(raw) as GeminiReply;
      } catch {
        // an unreadable reply is treated like an empty one: the answer waits for review
      }
      const verdict = readGeminiVerdict(reply, used, search);
      const c = reply.candidates?.[0];
      console.log(
        JSON.stringify({
          checker: "gemini",
          bytes: raw.length,
          finish: c?.finishReason ?? null,
          parts: c?.content?.parts?.length ?? 0,
          tokens: reply.usageMetadata ?? null,
          verdict: verdict.verdict,
          readMs: Date.now() - started,
        })
      );
      return verdict;
    },
  };
}
