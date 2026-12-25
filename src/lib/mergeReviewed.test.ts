import { describe, expect, it } from "vitest";
import { applyJudgement } from "../../scripts/bank/judge.mjs";
import { addUrduAnswers, parseUrduFile } from "../../scripts/bank/urdu.mjs";
import { judgementsFromExport } from "../../scripts/merge-reviewed.mjs";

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
