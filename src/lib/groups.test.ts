import { beforeEach, describe, expect, it } from "vitest";
import { codeFrom, inviteLink, joinGroup, loadGroups, postDailyScore, saveGroups, type Membership } from "./groups";
import { configureApi } from "./remote";

// A minimal in-memory localStorage for the Node test environment.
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

const member = (code: string): Membership => ({ code, name: `Group ${code}`, nickname: "Me", secret: "s".repeat(48), sent: [] });
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => memory.clear());

describe("friends' groups on this device", () => {
  it("reads an invite code however it is given", () => {
    expect(codeFrom("abcd-2345")).toBe("ABCD2345");
    expect(codeFrom("https://ghawwas-al-ilm.co.uk/?group=M9DQP4TH")).toBe("M9DQP4TH");
    expect(inviteLink("M9DQP4TH", "https://ghawwas-al-ilm.co.uk")).toBe("https://ghawwas-al-ilm.co.uk/?group=M9DQP4TH");
  });

  it("ignores damaged saved groups", () => {
    localStorage.setItem("ghawwas.groups.v1", JSON.stringify([member("AAAAAAAA"), { code: 3 }, "x"]));
    expect(loadGroups().map((g) => g.code)).toEqual(["AAAAAAAA"]);
    localStorage.setItem("ghawwas.groups.v1", "not json");
    expect(loadGroups()).toEqual([]);
  });

  it("keeps a joined group, and shows the server's reason when joining fails", async () => {
    configureApi({ base: "/api", fetch: (async () => reply(201, { code: "BBBBBBBB", name: "Family", nickname: "Me", secret: "t".repeat(48) })) as typeof fetch });
    expect((await joinGroup("bbbb-bbbb", "Me")).ok).toBe(true);
    expect(loadGroups()[0]).toMatchObject({ code: "BBBBBBBB", name: "Family", sent: [] });
    configureApi({ fetch: (async () => reply(409, { error: "nickname_taken", message: "Someone in that group already has that nickname." })) as typeof fetch });
    expect(await joinGroup("CCCCCCCC", "Me")).toEqual({ ok: false, message: "Someone in that group already has that nickname.", code: "nickname_taken" });
  });

  it("posts a daily total to each group once, and forgets a group the server no longer has", async () => {
    saveGroups([member("AAAAAAAA"), member("GONEGONE")]);
    const posts: string[] = [];
    configureApi({
      fetch: (async (url: string, init?: RequestInit) => {
        if (url.includes("GONEGONE")) return reply(404, { error: "no_group", message: "There is no group with that code." });
        if (init?.method === "POST") posts.push(url);
        return reply(200, { code: "AAAAAAAA", name: "Group", dive: 4, members: [{ nickname: "Me", points: 145, week: 145, you: true }] });
      }) as typeof fetch,
    });
    const boards = await postDailyScore(4, 145);
    expect(boards.map((b) => b.code)).toEqual(["AAAAAAAA"]);
    expect(loadGroups().map((g) => g.code)).toEqual(["AAAAAAAA"]);
    expect(loadGroups()[0].sent).toEqual([4]);
    await postDailyScore(4, 145);
    expect(posts).toHaveLength(1);
  });
});
