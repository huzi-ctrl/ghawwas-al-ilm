import { describe, expect, it } from "vitest";
import { judgementsFromExport } from "../../scripts/merge-reviewed.mjs";

describe("merging reviewed answers into the public content files", () => {
  it("never writes who the reviewer was", () => {
    const entry = { text: "A", textAr: null, aliases: [], level: 3, reason: "Because.", sources: [], reviewedBy: "someone@example.org" };
    const { q } = judgementsFromExport({ questions: { q: { entries: [entry] } } }) as Record<string, { add: string[] }>;
    expect(q.add).toEqual(["3 | A |  |  | Because. Verified by a reviewer. | "]);
  });
});
