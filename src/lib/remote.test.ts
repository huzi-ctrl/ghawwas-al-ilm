import { beforeEach, describe, expect, it } from "vitest";
import { getQuestion } from "./questions";
import { apiHealth, checkAnswerRemotely, configureApi, installErrorReporting, loadArchive, sendQueuedAnswers, withArchiveAnswers, type ArchiveAnswerDto } from "./remote";
import { roomIsGone } from "./roomClient";
import { loadReviewQueue, queueForReview } from "./storage";
import { validateAnswer } from "./validation";

const memory = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: (i: number) => [...memory.keys()][i] ?? null,
  get length() {
    return memory.size;
  },
} as Storage;

type Handler = (path: string, init: RequestInit) => Response | Promise<Response>;
let requests: { path: string; body: unknown }[] = [];

function serve(handler: Handler) {
  requests = [];
  configureApi({
    base: "/api",
    fetch: (async (url: string, init: RequestInit = {}) => {
      const path = String(url).replace(/^\/api/, "");
      requests.push({ path, body: init.body ? JSON.parse(String(init.body)) : undefined });
      return handler(path, init);
    }) as unknown as typeof fetch,
  });
}

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const fiqh = getQuestion("books-fiqh")!;
const reciters = getQuestion("quran-reciters")!;
// A made-up title: a real one may be added to the list, and is then scored as the listed answer.
const dto: ArchiveAnswerDto = {
  id: "arc-7",
  text: "Kifayat al-Zzuhri",
  textAr: "كفاية الززهري",
  aliases: ["Kifayat al-Zzuhri fi Sharh al-Qqasd"],
  level: 5,
  status: "ai_accepted",
  reason: "A Shafi'i commentary on al-Tanbih.",
  sources: [{ title: "Catalogue", url: "https://example.org/k" }, { title: "Bad", url: "javascript:alert(1)" }],
};

beforeEach(() => memory.clear());

describe("accepted answers that are already on the list", () => {
  it("adds their other spellings to the listed answer, not a second copy", () => {
    const surahs = getQuestion("quran-surahs")!;
    const insan = validateAnswer(surahs, "Al-Insan") as { answer: { id: string; level: number } };
    const copy: ArchiveAnswerDto = { ...dto, id: "arc-825", text: "Surat Al-Insan", textAr: null, aliases: ["Zzqx Wwqx", "Al-Baqarah"], level: 1 };
    const next = withArchiveAnswers(surahs, [copy]);
    expect(next.answers).toHaveLength(surahs.answers.length);
    expect(validateAnswer(next, "Zzqx Wwqx")).toMatchObject({ status: "accepted", answer: { id: insan.answer.id, level: insan.answer.level } });
    expect(validateAnswer(next, "Al-Baqarah")).toMatchObject({ answer: { id: (validateAnswer(surahs, "Al-Baqarah") as { answer: { id: string } }).answer.id } });
  });

  it("adds the Urdu name of the copy too, unless it is another answer's name", () => {
    const surahs = getQuestion("quran-surahs")!;
    const listed = (validateAnswer(surahs, "Al-Insan") as { answer: { id: string } }).answer.id;
    const copy: ArchiveAnswerDto = { ...dto, id: "arc-825", text: "Surat Al-Insan", textAr: null, textUr: "ززقق وکپگ", aliases: [] };
    expect(validateAnswer(withArchiveAnswers(surahs, [copy]), "ززقق وکپگ")).toMatchObject({ status: "accepted", answer: { id: listed } });
    expect(withArchiveAnswers(surahs, [{ ...copy, textUr: "البقرۃ" }])).toBe(surahs);
  });

  it("joins a copy to the listed answer with the same Arabic name, and keeps the copy's English name as a spelling", () => {
    const disliked = getQuestion("fiqh-prayer-disliked")!;
    const copy: ArchiveAnswerDto = { ...dto, id: "arc-900", text: "Reciting Qur'an in ruku'", textAr: "القراءة في الركُوع", aliases: [], level: 3, status: "ai_accepted" };
    const next = withArchiveAnswers(disliked, [copy]);
    expect(next.answers).toHaveLength(disliked.answers.length);
    expect(validateAnswer(next, copy.text)).toMatchObject({ status: "accepted", answer: { id: "reciting-in-bowing", level: 6 } });
    expect(withArchiveAnswers(disliked, [{ ...copy, status: "verified" }]).answers).toHaveLength(disliked.answers.length + 1);
  });

  it("does not ask which book is meant when the only other one is a copy", () => {
    const next = withArchiveAnswers(fiqh, [{ ...dto, text: "Fath al-Qadir", textAr: null, aliases: [] }]);
    expect(validateAnswer(fiqh, "Fath al-Qadir").status).toBe("accepted");
    expect(validateAnswer(next, "Fath al-Qadir").status).toBe("accepted");
  });
});

describe("a live room that has gone", () => {
  it("is told apart from a connection that is down", async () => {
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    serve(() => json(404, { error: "no_room" }));
    expect(await roomIsGone("ABCD")).toBe(true);
    expect(requests[0].path).toBe("/rooms/ABCD");
    serve(() => ok({ code: "ABCD" }));
    expect(await roomIsGone("ABCD")).toBe(false);
    serve(() => {
      throw new TypeError("Failed to fetch");
    });
    expect(await roomIsGone("ABCD")).toBe(false);
  });
});

describe("the game without its API", () => {
  it("knows there is no API when the site has none, or it is unreachable", async () => {
    serve(() => new Response("<html>Not found</html>", { status: 404, headers: { "content-type": "text/html" } }));
    expect(await apiHealth()).toBeNull();
    serve(() => {
      throw new TypeError("Failed to fetch");
    });
    expect(await apiHealth()).toBeNull();
    serve(() => ok({ ok: true, checker: true, database: true }));
    expect(await apiHealth()).toEqual({ checker: true, database: true, checkerService: null, checkerSearches: null, checkerBackup: null });
  });

  it("asks again for the API after a failed try, and only once it is there keeps the reply", async () => {
    let up = false;
    serve(() => {
      if (!up) throw new TypeError("Failed to fetch");
      return ok({ ok: true, checker: true, database: true });
    });
    expect(await apiHealth()).toBeNull();
    up = true;
    expect((await apiHealth())?.checker).toBe(true);
    const asked = requests.length;
    await apiHealth();
    expect(requests).toHaveLength(asked);
  });

  it("keeps an answer for review on this device when the checker cannot be reached", async () => {
    serve(() => {
      throw new TypeError("Network down");
    });
    const outcome = await checkAnswerRemotely(fiqh, "Kifayat al-Zzuhri");
    expect(outcome).toMatchObject({ kind: "unverified", check: { verdict: "unavailable" } });
    expect(loadReviewQueue().map((q) => q.input)).toEqual(["Kifayat al-Zzuhri"]);
    // Later, when the API answers again, the saved answers are sent and the queue empties.
    serve(() => ok({ status: "pending", reason: "Saved for a reviewer to check." }));
    expect(await sendQueuedAnswers()).toBe(1);
    expect(loadReviewQueue()).toEqual([]);
    expect(requests[0]).toEqual({ path: "/check", body: { questionId: "books-fiqh", answer: "Kifayat al-Zzuhri" } });
  });

  it("treats a server error as unreachable, not as a wrong answer", async () => {
    serve(() => new Response("{}", { status: 500, headers: { "content-type": "application/json" } }));
    expect((await checkAnswerRemotely(fiqh, "x y z")).kind).toBe("unverified");
  });
});

describe("the answer checker's replies", () => {
  it("turns an accepted answer into a scorable answer added to the question, with safe sources only", async () => {
    serve(() => ok({ status: "accepted", answer: dto, verdict: "ai_accepted", cached: false }));
    const outcome = await checkAnswerRemotely(fiqh, "Kifayat al-Zzuhri");
    expect(outcome.kind).toBe("accepted");
    if (outcome.kind !== "accepted") return;
    expect(outcome.answer).toMatchObject({ id: "arc-7", text: "Kifayat al-Zzuhri", level: 5, archive: { status: "ai_accepted" } });
    expect(outcome.check.sources).toEqual([{ title: "Catalogue", url: "https://example.org/k" }]);
    // The question now accepts it, and its other spellings, without asking again.
    expect(validateAnswer(outcome.question, "كفاية الززهري")).toMatchObject({ status: "accepted", answer: { id: "arc-7" } });
    expect(validateAnswer(outcome.question, "kifayat al zzuhri fi sharh al qqasd")).toMatchObject({ status: "accepted" });
  });

  it("keeps an accepted answer's name and reason in Urdu, but not garbled ones", async () => {
    serve(() => ok({ status: "accepted", answer: { ...dto, textUr: "کفایۃ الزہری", reasonUr: "التنبیہ کی شافعی شرح۔" }, verdict: "ai_accepted", cached: false }));
    expect(await checkAnswerRemotely(fiqh, "Kifayat al-Zzuhri")).toMatchObject({ answer: { textUr: "کفایۃ الزہری" }, check: { reasonUr: "التنبیہ کی شافعی شرح۔" } });
    serve(() => ok({ status: "accepted", answer: { ...dto, textUr: "کفایۃ ভবিষ্যতের", reasonUr: null }, verdict: "ai_accepted", cached: false }));
    const garbled = await checkAnswerRemotely(fiqh, "Kifayat al-Zzuhri");
    expect(garbled.kind === "accepted" && garbled.answer.textUr).toBeUndefined();
    serve(() => ok({ status: "rejected", reason: "Not a reciter.", reasonUr: "یہ قاری نہیں۔", verdict: "ai_rejected", sources: [] }));
    expect(await checkAnswerRemotely(reciters, "Imam Ahmad")).toMatchObject({ kind: "rejected", check: { reasonUr: "یہ قاری نہیں۔" } });
  });

  it("scores another spelling of a listed answer as that answer", async () => {
    serve(() => ok({ status: "listed", answerId: "warsh", reason: "Another way of writing Warsh." }));
    const outcome = await checkAnswerRemotely(reciters, "Uthman al-Misri");
    expect(outcome).toMatchObject({ kind: "accepted", answer: { id: "warsh" }, check: { verdict: "ai_accepted" } });
  });

  it("passes on rejections and answers awaiting review", async () => {
    serve(() => ok({ status: "rejected", reason: "Not a reciter.", verdict: "ai_rejected", sources: [] }));
    expect(await checkAnswerRemotely(reciters, "Imam Ahmad")).toMatchObject({ kind: "rejected", check: { verdict: "ai_rejected", reason: "Not a reciter." } });
    serve(() => ok({ status: "pending", reason: "No source found." }));
    expect(await checkAnswerRemotely(reciters, "Someone")).toMatchObject({ kind: "unverified", check: { verdict: "pending", reason: "No source found." } });
    expect(loadReviewQueue()).toEqual([]); // the server already has it
  });
});

describe("answers accepted since the bank was written", () => {
  it("adds them to a dive's questions, keeping the level each was given", async () => {
    serve(() => ok({ day: "2026-12-14", questions: { "books-fiqh": { answers: [dto] } } }));
    const loaded = await loadArchive([fiqh, reciters]);
    expect(loaded?.map((q) => q.id)).toEqual(["books-fiqh"]);
    const added = loaded![0].answers.at(-1)!;
    expect(added.id).toBe("arc-7");
    expect(added.level).toBe(dto.level);
    expect(withArchiveAnswers(loaded![0], [dto])).toBe(loaded![0]);
  });
});


describe("answers saved on this device", () => {
  it("sends each queued answer once, even when sending is asked for twice at the same time", async () => {
    queueForReview({ questionId: "books-fiqh", input: "Aaa bbb", at: 1 });
    queueForReview({ questionId: "books-fiqh", input: "Ccc ddd", at: 2 });
    serve(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return ok({ status: "pending", reason: "Saved for a reviewer to check." });
    });
    const [a, b] = await Promise.all([sendQueuedAnswers(), sendQueuedAnswers()]);
    expect(a).toBe(2);
    expect(b).toBe(2);
    expect(requests.map((r) => (r.body as { answer: string }).answer)).toEqual(["Aaa bbb", "Ccc ddd"]);
    expect(loadReviewQueue()).toEqual([]);
  });

  it("drops an answer the site refuses for good, so it does not hold up the ones behind it", async () => {
    queueForReview({ questionId: "a-retired-question", input: "Aaa bbb", at: 1 });
    queueForReview({ questionId: "books-fiqh", input: "Ccc ddd", at: 2 });
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    serve((_, init) => (String(init.body).includes("retired") ? json(404, { error: "unknown_question" }) : json(200, { status: "pending", reason: "Saved" })));
    expect(await sendQueuedAnswers()).toBe(1);
    expect(loadReviewQueue()).toEqual([]);
    // Over a limit, or a page that is not the API's: kept for later.
    queueForReview({ questionId: "books-fiqh", input: "Eee fff", at: 3 });
    serve(() => json(429, { error: "too_many_answers" }));
    expect(await sendQueuedAnswers()).toBe(0);
    serve(() => new Response("Not found", { status: 404 }));
    expect(await sendQueuedAnswers()).toBe(0);
    expect(loadReviewQueue()).toHaveLength(1);
    localStorage.clear();
  });

  it("tells the player an answer refused for being one too many is kept, not lost", async () => {
    serve(() => new Response('{"error":"too_many_answers"}', { status: 429, headers: { "content-type": "application/json" } }));
    const outcome = await checkAnswerRemotely(fiqh, "Kifayat al-Zzuhri");
    expect(outcome).toMatchObject({ kind: "unverified", check: { reason: expect.stringMatching(/kept on your device/) } });
    expect(loadReviewQueue().map((q) => q.input)).toEqual(["Kifayat al-Zzuhri"]);
  });

  it("keeps an answer queued when the server says too many were sent", async () => {
    queueForReview({ questionId: "books-fiqh", input: "Aaa bbb", at: 1 });
    serve(() => new Response('{"error":"too_many_answers"}', { status: 429, headers: { "content-type": "application/json" } }));
    expect(await sendQueuedAnswers()).toBe(0);
    expect(loadReviewQueue().map((q) => q.input)).toEqual(["Aaa bbb"]);
  });
});

describe("errors in the game", () => {
  it("reports uncaught errors and rejections, each message once and at most five a page", async () => {
    serve(() => ok({ ok: true, logged: true }));
    const listeners = new Map<string, (event: unknown) => void>();
    installErrorReporting({ addEventListener: ((type: string, fn: (event: unknown) => void) => void listeners.set(type, fn)) as Window["addEventListener"] });
    listeners.get("error")!({ error: new Error("boom") });
    listeners.get("error")!({ error: new Error("boom") });
    listeners.get("unhandledrejection")!({ reason: "lost" });
    for (let i = 0; i < 10; i++) listeners.get("error")!({ error: new Error(`e${i}`) });
    await new Promise((r) => setTimeout(r, 0));
    const sent = requests.filter((r) => r.path === "/client-error").map((r) => (r.body as { message: string }).message);
    expect(sent).toEqual(["boom", "lost", "e0", "e1", "e2"]);
  });
});
