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
  /** Let the model use Google Search (paid tier for Gemini 3 and newer). */
  search?: boolean;
  /** The API's base address; change it only to route calls through a gateway (or a test server). */
  apiUrl?: string;
  maxTokens?: number;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_TIMEOUT_MS = 22_000;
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
    service: "Google's Gemini",
    searches: search,
    async check(question: Question, input: string) {
      const body = {
        systemInstruction: { parts: [{ text: systemPrompt(search) }] },
        contents: [{ role: "user", parts: [{ text: buildUserMessage(question, input) }] }],
        ...(search ? { tools: [{ google_search: {} }] } : {}),
        generationConfig: {
          maxOutputTokens: options.maxTokens ?? 1024,
          // Without tools the reply can be held to JSON; with search the prompt asks for it instead.
          ...(search ? {} : { responseMimeType: "application/json" }),
        },
      };
      const response = await doFetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": options.apiKey },
        body: JSON.stringify(body),
        // Below the game's own wait (CHECK_TIMEOUT_MS), so the answer can still be saved for review.
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Gemini API ${response.status}: ${detail.slice(0, 200)}`);
      }
      const raw = await response.text();
      const started = Date.now();
      let reply: GeminiReply = {};
      try {
        reply = JSON.parse(raw) as GeminiReply;
      } catch {
        // an unreadable reply is treated like an empty one: the answer waits for review
      }
      const verdict = readGeminiVerdict(reply, model, search);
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
