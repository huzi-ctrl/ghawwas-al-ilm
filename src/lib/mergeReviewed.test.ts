import { describe, expect, it } from "vitest";
import { applyJudgement } from "../../scripts/bank/judge.mjs";
import { addUrduAnswers, parseUrduFile } from "../../scripts/bank/urdu.mjs";
import { divesNear, judgementsFromExport, levelsToApply, setIncludedLevel } from "../../scripts/merge-reviewed.mjs";

type Judgement = { add: string[]; urdu: Record<string, string> };
const entry = { text: "A", textAr: null, textUr: null as string | null, aliases: [], level: 3, reason: "Because.", sources: [], reviewedBy: "someone@example.org" };

describe("merging reviewed answers into the public content files", () => {
  it("never writes who the reviewer was", () => {
    const { q } = judgementsFromExport({ questions: { q: { entries: [entry] } } }) as Record<string, Judgement>;
    expect(q.add).toEqual(["3 | A |  |  | Because. Verified by a reviewer. | "]);
  });

  it("puts an answer's Urdu name in the Urdu file, under the id the answer got", () => {
    const exported = { questions: { q: { entries: [{ ...entry, text: "Ibn Sina", textUr: "ابنِ سینا" }, { ...entry, text: "Cow", textUr: "گائے" }, { ...entry, text: "Ant" }] } } };
    const { q } = judgementsFromExport(exported) as Record<string, Judgement>;
    const { ids } = applyJudgement("=== q\nprompt: Name one\nanswers:\nlevel: 1\nCow | بقرة\n", "q", q);
    // "Cow" is there already, so it gets no second line; "Ant" has no Urdu name.
    expect(Object.values(ids)).toEqual(["ibn-sina", "ant"]);
    const names = Object.fromEntries(Object.entries(q.urdu).flatMap(([line, urdu]) => (ids[line] ? [[ids[line], urdu]] : [])));
    const before = "=== q\nprompt: ایک بتائیں\nanswers:\ncow | گائے\nnear:\nCat | بلی | نہیں۔\n\n=== r\nprompt: دوسرا\nanswers:\n";
    const { questions, errors } = parseUrduFile(addUrduAnswers(before, "q", names), "test.txt") as {
      questions: Record<string, { answers: Record<string, string[]> }>;
      errors: string[];
    };
    expect(errors).toEqual([]);
    expect(questions.q.answers).toEqual({ cow: ["گائے"], "ibn-sina": ["ابنِ سینا"] });
    expect(questions.r.answers).toEqual({});
    // A question with no Urdu yet, or an id that has a name, changes nothing.
    expect(addUrduAnswers(before, "s", names)).toBe(before);
    expect(addUrduAnswers(before, "q", { cow: "بقرہ" })).toBe(before);
  });
});

describe("merging the levels reviewers chose", () => {
  const question = {
    answers: [
      { id: "own", level: 3 },
      { id: "borrowed", level: 5, from: "other" },
      { id: "done", level: 2 },
      { id: "moved", level: 4 },
    ],
  };

  it("applies a choice only to an answer that still has the level it was chosen from", () => {
    const levels = [
      { answerId: "own", level: 1, from: 3 },
      { answerId: "borrowed", level: 4, from: 5 },
      { answerId: "done", level: 2, from: 6 },
      { answerId: "moved", level: 1, from: 2 },
      { answerId: "gone", level: 1, from: 2 },
    ];
    expect(levelsToApply(question, levels)).toEqual({
      set: { own: 1 },
      included: [{ from: "other", answerId: "borrowed", level: 4 }],
      stale: ["moved: chosen as 1 when it was 2, but it is 4 now", "gone: not on the list any more"],
    });
    expect(levelsToApply(undefined, [levels[0]]).stale).toHaveLength(1);
  });

  it("sets a borrowed answer's level in the include line of that question only", () => {
    const text = "=== a\nprompt: A\ninclude: other=own+1 -x @borrowed=2, third\nanswers:\nlevel: 1\nCow\n\n=== b\nprompt: B\ninclude: other\nanswers:\n";
    const out = setIncludedLevel(text, "a", "other", "borrowed", 4);
    expect(out).toContain("include: other=own+1 -x @borrowed=4, third\n");
    expect(out).toContain("include: other\nanswers:");
    expect(() => setIncludedLevel(text, "a", "nowhere", "borrowed", 4)).toThrow();
  });

  it("names the questions of today's and tomorrow's dives, by the UK date", () => {
    const schedule = { dives: [["a"], ["b"], ["c"]], easy: [["d"], ["e"], ["f"]] };
    expect(divesNear(schedule, new Date("2026-12-15T12:00:00Z"))).toEqual(["b", "c", "e", "f"]);
    expect(divesNear(schedule, new Date("2027-12-15T12:00:00Z"))).toEqual([]);
  });
});
