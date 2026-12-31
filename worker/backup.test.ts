import { describe, expect, it, vi } from "vitest";
import { getQuestion } from "../src/lib/questions";
import { CHECK_TIMEOUT_MS } from "../src/config/rules";
import { BACKUP_DEFAULT_MODEL, BACKUP_TIMEOUT_MS, MAIN_TIMEOUT_MS, readBackupVerdict, withBackup } from "./backup";
import { chooseVerifier } from "./checker";
import { relayFetch, type RelayBinding } from "./relayFetch";
import { testDatabase } from "./test/sqlite-d1";
import type { Verifier } from "./verifier";

const reciters = getQuestion("quran-reciters")!;
const good = { verdict: "correct", same_as_listed: null, canonical: "Nafi' al-Madani", aliases: [], reason: "A canonical reader.", familiarity: 4, confidence: "high" };
const chat = (json: unknown) => ({ choices: [{ message: { content: JSON.stringify(json) } }], usage: { prompt_tokens: 900, completion_tokens: 200 } });
const busy: Verifier = { service: "Main", searches: false, check: async () => Promise.reject(new Error("503")) };

describe("the backup checker", () => {
  it("reads both reply shapes, and holds a verdict to the same rules", () => {
    expect(readBackupVerdict(chat(good), "m")).toMatchObject({ verdict: "correct", usage: { inputTokens: 900, outputTokens: 200 }, model: "m" });
    expect(readBackupVerdict({ response: JSON.stringify(good) }, "m").verdict).toBe("correct");
    expect(readBackupVerdict({ response: good }, "m").verdict).toBe("correct");
    expect(readBackupVerdict(chat({ ...good, confidence: "medium" }), "m").verdict).toBe("uncertain");
    for (const odd of [null, "x", {}, { choices: [] }, { response: "no idea" }]) expect(readBackupVerdict(odd, "m").verdict).toBe("uncertain");
  });

  it("is asked only when the main checker fails, and marks its verdict", async () => {
    const run = vi.fn(async () => chat(good));
    const fine: Verifier = { check: async () => ({ ...readBackupVerdict(chat(good), "main") }) };
    expect((await withBackup(fine, { ai: { run } }, async () => true).check(reciters, "Nafi")).backup).toBeUndefined();
    expect(run).not.toHaveBeenCalled();
    const v = withBackup(busy, { ai: { run } }, async () => true);
    expect(v).toMatchObject({ service: "Main", searches: false, backup: "Cloudflare" });
    expect(await v.check(reciters, "Nafi")).toMatchObject({ verdict: "correct", backup: true, model: BACKUP_DEFAULT_MODEL });
  });

  it("leaves the main checker's failure standing when it is unsure, slow, broken or over its limit", async () => {
    const ask = (run: () => Promise<unknown>, allowed = true) => withBackup(busy, { ai: { run }, timeoutMs: 20 }, async () => allowed).check(reciters, "x");
    await expect(ask(async () => chat({ ...good, verdict: "uncertain" }))).rejects.toThrow("503");
    await expect(ask(() => new Promise(() => {}))).rejects.toThrow("503");
    await expect(ask(async () => Promise.reject(new Error("no neurons left")))).rejects.toThrow("503");
    const run = vi.fn(async () => chat(good));
    await expect(ask(run, false)).rejects.toThrow("503");
    expect(run).not.toHaveBeenCalled();
  });

  it("finishes, main checker included, before the game stops waiting", () => {
    expect(MAIN_TIMEOUT_MS + BACKUP_TIMEOUT_MS).toBeLessThan(CHECK_TIMEOUT_MS - 2_000);
  });

  it("is chosen with the AI binding, stops at its daily limit, and can be turned off", async () => {
    const DB = testDatabase();
    const AI = { run: vi.fn(async () => chat(good)) };
    const fetcher = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("bad place", { status: 400 }));
    try {
      const v = chooseVerifier({ DB, GEMINI_API_KEY: "g", AI, BACKUP_DAILY_LIMIT: "1" })!;
      expect((await v.check(reciters, "Nafi")).backup).toBe(true);
      await expect(v.check(reciters, "Nafi")).rejects.toThrow(/400/);
      expect(AI.run).toHaveBeenCalledTimes(1);
      expect(chooseVerifier({ DB, GEMINI_API_KEY: "g", AI, BACKUP_DAILY_LIMIT: "0" })!.backup).toBeUndefined();
      expect(chooseVerifier({ DB, GEMINI_API_KEY: "g" })!.backup).toBeUndefined();
      expect(chooseVerifier({ DB, AI })).toBeNull();
    } finally {
      fetcher.mockRestore();
    }
  });
});

describe("the relay in the EU", () => {
  const binding = (fetcher: (r: Request) => Promise<Response>) => {
    const jurisdiction = vi.fn(() => ({ idFromName: (n: string) => n, get: () => ({ fetch: fetcher }) }));
    return { jurisdiction } as unknown as RelayBinding & { jurisdiction: typeof jurisdiction };
  };

  it("sends the call through the EU object, unchanged", async () => {
    let seen: Request | null = null;
    const relay = binding(async (r) => ((seen = r), new Response("ok")));
    const direct = vi.fn();
    const response = await relayFetch(relay, direct as unknown as typeof fetch)("https://google.example/x", { method: "POST", headers: { "x-goog-api-key": "k" }, body: "{}" });
    expect(await response.text()).toBe("ok");
    expect(relay.jurisdiction).toHaveBeenCalledWith("eu");
    expect(seen!.url).toBe("https://google.example/x");
    expect(seen!.headers.get("x-goog-api-key")).toBe("k");
    expect(await seen!.text()).toBe("{}");
    expect(direct).not.toHaveBeenCalled();
  });

  it("calls directly if the relay fails, but not once time is up", async () => {
    const relay = binding(async () => Promise.reject(new Error("relay down")));
    const direct = vi.fn(async () => new Response("direct"));
    const send = relayFetch(relay, direct as unknown as typeof fetch);
    expect(await (await send("https://google.example/x")).text()).toBe("direct");
    await expect(send("https://google.example/x", { signal: AbortSignal.abort() })).rejects.toThrow();
    expect(direct).toHaveBeenCalledTimes(1);
  });
});
