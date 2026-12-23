import { describe, expect, it } from "vitest";
import { cleanName as groupName } from "../../worker/groups";
import { cleanName as roomName } from "./room";

describe("names players choose", () => {
  it("cannot turn the text around them back to front, in a Halaqa or a group", () => {
    for (const clean of [roomName, (n: string) => groupName(n, 20)]) {
      expect(clean("\u202eAmina\u2066 \u200b<b>")).toBe("Amina b");
      expect(clean("  أمينة   بنت علي ")).toBe("أمينة بنت علي");
      expect(clean("x".repeat(30))).toHaveLength(20);
      expect(clean("\u200b\u202e")).toBe("");
    }
  });
});
