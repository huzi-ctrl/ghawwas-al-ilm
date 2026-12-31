import { describe, expect, it, vi } from "vitest";
import { getQuestion } from "../src/lib/questions";
import { CHECK_TIMEOUT_MS } from "../src/config/rules";
import { BACKUP_TIMEOUT_MS, GROQ_URL, groqBackup, MAIN_TIMEOUT_MS, OPENROUTER_URL, openRouterBackup, readBackupVerdict, withBackup, type Backup } from "./backup";
import { chooseVerifier } from "./checker";
import { relayFetch, type RelayBinding } from "./relayFetch";
import { testDatabase } from "./test/sqlite-d1";
import type { Verifier } from "./verifier";

const reciters = getQuestion("quran-reciters")!;
const good = { verdict: "correct", same_as_listed: null, canonical: "Nafi' al-Madani", aliases: [], reason: "A canonical reader.", familiarity: 4, confidence: "high" };
const chat = (json: unknown) => ({ choices: [{ message: { content: JSON.stringify(json) } }], usage: { prompt_tokens: 900, completion_tokens: 200 } });
const busy: Verifier = { service: "Main", searches: false, check: async () => Promise.reject(new Error("503")) };

const backup = (name: string, ask: Backup["ask"]): Backup => ({ name, model: `${name}-model`, ask });
const never = () => new Promise<never>(() => {});
const down = async () => Promise.reject(new Error("down"));

describe("the backup checkers", () => {
  it("read both reply shapes, hold a verdict to the same rules, and fail on an unusable reply", () => {
    expect(readBackupVerdict(chat(good), "m")).toMatchObject({ verdict: "correct", usage: { inputTokens: 900, outputTokens: 200 }, model: "m" });
    expect(readBackupVerdict({ response: JSON.stringify(good) }, "m").verdict).toBe("correct");
    expect(readBackupVerdict({ response: good }, "m").verdict).toBe("correct");
    expect(readBackupVerdict(chat({ ...good, confidence: "medium" }), "m").verdict).toBe("uncertain");
    for (const odd of [null, "x", {}, { choices: [] }, { response: "no idea" }]) expect(() => readBackupVerdict(odd, "m")).toThrow("no usable verdict");
  });

  it("are asked only when the main checker fails, and mark their verdict", async () => {
    const ask = vi.fn(async () => chat(good));
    const fine: Verifier = { check: async () => readBackupVerdict(chat(good), "main") };
    expect((await withBackup(fine, [backup("A", ask)]).check(reciters, "Nafi")).backup).toBeUndefined();
    expect(ask).not.toHaveBeenCalled();
    const v = withBackup(busy, [backup("A", ask), backup("B", ask)]);
    expect(v).toMatchObject({ service: "Main", searches: false, backup: "A, B" });
    expect(await v.check(reciters, "Nafi")).toMatchObject({ verdict: "correct", backup: true, model: "A-model" });
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("take over from one another when one fails, gives nonsense or is slow", async () => {
    const run = (...list: Backup["ask"][]) => withBackup(busy, list.map((a, i) => backup(String(i), a)), 500, 10).check(reciters, "x");
    const fine = async () => chat(good);
    expect((await run(down, fine)).model).toBe("1-model");
    expect((await run(down, async () => ({ response: "hm" }), fine)).model).toBe("2-model");
    expect((await run(never, never, fine)).model).toBe("2-model");
    expect((await run(never, down, fine)).model).toBe("2-model");
  });

  it("leave the main checker's failure standing when all fail, time is up, or the first to answer is unsure", async () => {
    const run = (...list: Backup["ask"][]) => withBackup(busy, list.map((a, i) => backup(String(i), a)), 40, 10).check(reciters, "x");
    await expect(run(down, down)).rejects.toThrow("503");
    await expect(run(never, never)).rejects.toThrow("503");
    const second = vi.fn(async () => chat(good));
    await expect(run(async () => chat({ ...good, verdict: "uncertain" }), second)).rejects.toThrow("503");
    expect(second).not.toHaveBeenCalled();
  });

  it("finish, main checker included, before the game stops waiting", () => {
    expect(MAIN_TIMEOUT_MS + BACKUP_TIMEOUT_MS).toBeLessThan(CHECK_TIMEOUT_MS - 2_000);
  });

  it("send Groq and OpenRouter the key in a header, and OpenRouter only free models", async () => {
    const sent: { url: string; init: RequestInit }[] = [];
    const send = (async (url: string, init: RequestInit) => (sent.push({ url, init }), new Response(JSON.stringify(chat(good))))) as unknown as typeof fetch;
    const signal = new AbortController().signal;
    await groqBackup("g-key", undefined, send).ask([], signal);
    await openRouterBackup("o-key", undefined, send)!.ask([], signal);
    await openRouterBackup("o-key", "paid/model, x/y:free", send)!.ask([], signal);
    expect(sent.map((s) => s.url)).toEqual([GROQ_URL, OPENROUTER_URL, OPENROUTER_URL]);
    expect((sent[0].init.headers as Record<string, string>).authorization).toBe("Bearer g-key");
    expect(JSON.parse(sent[1].init.body as string).models.every((m: string) => m.endsWith(":free"))).toBe(true);
    expect(JSON.parse(sent[2].init.body as string).models).toEqual(["x/y:free"]);
    expect(openRouterBackup("o-key", "paid/model", send)).toBeNull();
    const refused = (async () => new Response("limit", { status: 429 })) as unknown as typeof fetch;
    await expect(groqBackup("k", undefined, refused).ask([], signal)).rejects.toThrow("429");
  });
});

describe("choosing the backups", () => {
  it("uses those with a binding or key, stops Workers AI at its daily limit, and skips Gemini where it is not offered", async () => {
    const DB = testDatabase();
    const AI = { run: vi.fn(async () => chat(good)) };
    const urls: string[] = [];
    const fetcher = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => (urls.push(String(url)), new Response("no", { status: 400 })));
    try {
      const v = chooseVerifier({ DB, GEMINI_API_KEY: "g", AI, BACKUP_DAILY_LIMIT: "1" }, "PK")!;
      expect((await v.check(reciters, "Nafi")).backup).toBe(true);
      await expect(v.check(reciters, "Nafi")).rejects.toThrow(/400/);
      expect(AI.run).toHaveBeenCalledTimes(1);
      expect(urls.every((u) => u.includes("googleapis"))).toBe(true);

      urls.length = 0;
      const syria = chooseVerifier({ DB: testDatabase(), GEMINI_API_KEY: "g", AI }, "SY")!;
      expect((await syria.check(reciters, "Nafi")).backup).toBe(true);
      expect(urls).toEqual([]);

      const names = (extra: object) => chooseVerifier({ DB, GEMINI_API_KEY: "g", ...extra })!.backup;
      expect(names({ AI, GROQ_API_KEY: "q", OPENROUTER_API_KEY: "o" })).toBe("Cloudflare, Groq, OpenRouter");
      expect(names({ AI, BACKUP_DAILY_LIMIT: "0", GROQ_API_KEY: "q" })).toBe("Groq");
      expect(names({})).toBeUndefined();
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
