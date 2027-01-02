import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCategoryFile, readBank, serializeBank } from "../../scripts/bank/format.mjs";
import { cleanArabicText } from "./arabic";
import { dailyQuestions } from "./daily";
import { printedWords } from "./others";
import {
  CATEGORIES,
  deeperAnswers,
  getQuestion,
  nearMissNoteAr,
  pickGameQuestions,
  QUESTION_BANK,
  QUESTIONS,
  seededRandom,
  type Question,
} from "./questions";
import { answerRarity, isLevel, questionRarity } from "./rarity";
import { QUESTIONS_PER_GAME } from "./scoring";
import { indexQuestion, keywordGroups, validateAnswer } from "./validation";

describe("question bank integrity", () => {
  it("covers all ten categories", () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([
      "quran", "hadith", "sahabah", "prophets", "scholars", "books", "history", "fiqh", "arabic", "geography",
    ]);
    for (const c of CATEGORIES) {
      expect(QUESTIONS.some((q) => q.category === c.id), c.id).toBe(true);
      expect(c.nameAr).toMatch(/[؀-ۿ]/);
    }
  });

  it("has enough distinct categories for a seven-question dive", () => {
    expect(new Set(QUESTIONS.map((q) => q.category)).size).toBeGreaterThanOrEqual(QUESTIONS_PER_GAME);
  });

  it("gives every question unique ids, familiarity levels, sources and a review status", () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) {
      expect(q.prompt.length, q.id).toBeGreaterThan(10);
      expect(["draft", "reviewed", "published"]).toContain(q.status);
      expect(new Set(q.answers.map((a) => a.id)).size, q.id).toBe(q.answers.length);
      for (const a of q.answers) {
        expect(isLevel(a.level), `${q.id}/${a.id}`).toBe(true);
        expect(a.source, `${q.id}/${a.id} needs a source`).toBeTruthy();
      }
      expect(q.answers.some((a) => a.level === 1), `${q.id} needs a best-known answer`).toBe(true);
      expect(q.answers.some((a) => questionRarity(q).get(a.id)?.grade === "shaykhAlIslam"), `${q.id} needs a rarest answer`).toBe(true);
    }
    expect(QUESTION_BANK.status).toBe("draft");
  });

  it("accepts every answer's own name and aliases as that answer (or an equally common one)", () => {
    for (const q of QUESTIONS) {
      for (const a of q.answers) {
        for (const form of [a.text, a.textAr, ...a.aliases]) {
          if (!form) continue;
          const r = validateAnswer(q, form);
          // A name shared by several books asks the player for the author (see "ambiguous").
          if (r.status === "ambiguous") {
            expect(r.answers.map((x) => x.id), `${q.id}: "${form}"`).toContain(a.id);
            continue;
          }
          expect(r.status, `${q.id}: "${form}"`).toBe("accepted");
          if (r.status === "accepted" && r.answer.id !== a.id) {
            // A shared spelling may resolve to another answer, but never to a rarer one.
            expect(r.points, `${q.id}: "${form}" → ${r.answer.text}`).toBeLessThanOrEqual(answerRarity(q, a.id).points);
          }
        }
      }
    }
  }, 60_000);

  it("only shares spellings between answers deliberately", () => {
    // Shared on purpose; the more common answer wins.
    const allowed = new Set([
      "arabic-letters:ta", "arabic-letters:za", "arabic-letters:ha", // ت/ط, ز/ظ, ح/ه typed without dots
      "arabic-sun-letters:ta", "arabic-sun-letters:za",
      "scholars-shafii:ibnhajar", // al-'Asqalani and al-Haytami
      "history-abbasid-caliphs:rashid", // Harun al-Rashid and al-Rashid billah
      "arabic-numbers:خمس", "arabic-numbers:عشر", // unvowelled: five or a fifth, ten or a tenth
      "books-hanafi:mabsut", "books-fiqh:mabsut", // al-Sarakhsi's al-Mabsut and al-Shaybani's al-Asl, called "Al-Mabsut"
      "books-fiqh:hujjah", // al-Shaybani's al-Hujjah 'ala Ahl al-Madinah and al-Shafi'i's lost al-Hujjah
    ]);
    for (const q of QUESTIONS) {
      const index = indexQuestion(q);
      const owners = new Map<string, Set<string>>();
      const keysOf = new Map<string, string[]>();
      for (const e of index.answers) {
        const set = owners.get(e.canonical) ?? new Set();
        set.add(e.target.id);
        owners.set(e.canonical, set);
        keysOf.set(e.target.id, [...(keysOf.get(e.target.id) ?? []), e.canonical]);
      }
      for (const [key, ids] of owners) {
        if (ids.size < 2 || allowed.has(`${q.id}:${key}`)) continue;
        // A regnal name typed without its number ("Murad") belongs to every Murad.
        const regnal = [...ids].every((id) => keysOf.get(id)!.some((k) => k.startsWith(key) && /^\d+$/.test(k.slice(key.length))));
        expect(regnal, `${q.id}: "${key}" → ${[...ids]}`).toBe(true);
      }
    }
  });

  it("rejects every near-miss spelling, unless an answer is written the same way", () => {
    const written = (s: string) => s.toLowerCase().replace(/[’ʿʾ‘]/g, "'");
    for (const q of QUESTIONS) {
      const answers = new Set(q.answers.flatMap((a) => [a.text, a.textAr ?? "", ...a.aliases]).map(written));
      for (const n of q.nearMisses) {
        for (const form of [n.text, ...n.aliases]) {
          // "Za" is both ز (accepted) and ظ (a near miss): the answer wins.
          if (answers.has(written(form))) continue;
          const r = validateAnswer(q, form);
          // A title several books share asks for the author, which is no acceptance either.
          expect(["rejected", "ambiguous"], `${q.id}: near-miss "${form}"`).toContain(r.status);
        }
      }
    }
  });

  it("writes every near miss's Arabic note in Arabic, with the numbers of the English one", () => {
    const numbers = (text: string) => (text.match(/\d+/g) ?? []).sort().join(" ");
    // Numbers the Arabic writes as words, and years it writes in full.
    const asInArabic = (note: string) => note.replace(/\b(25 prophets|8th century)/, "").replace("1922–24", "1922–1924");
    for (const q of QUESTION_BANK.questions) {
      for (const m of q.nearMisses) {
        if (m.noteAr === undefined) continue;
        expect(cleanArabicText(m.noteAr), `${q.id}: ${m.text}`).toBe(m.noteAr);
        // Arabic's own letters, not the Urdu ones that look like them.
        expect(m.noteAr, `${q.id}: ${m.text}`).not.toMatch(/[یکہے]/);
        expect(numbers(m.noteAr!), `${q.id}: ${m.text}: ${m.noteAr}`).toBe(numbers(asInArabic(m.note)));
      }
    }
  });

  it("finds the Arabic note of a near miss saved before it had one", () => {
    const { nearMisses } = getQuestion("quran-animals")!;
    const cat = nearMisses.find((m) => m.text === "Cat")!;
    expect(cat.noteAr).toMatch(/القطة/);
    expect(nearMissNoteAr("quran-animals", { text: "Cat" })).toBe(cat.noteAr);
    expect(nearMissNoteAr("quran-animals", { text: "Cat", noteAr: "كما حُفظت" })).toBe("كما حُفظت");
    expect(nearMissNoteAr("quran-animals", { text: "No such near miss" })).toBeNull();
    expect(nearMissNoteAr("no-such-question", { text: "Cat" })).toBeNull();
  });

  it("pays at most level 2 for a word copied from the question itself", () => {
    // Words that are also the name of an answer somewhere: Ur, the measure mann (and manna), a water fountain (sabil).
    const homographs = new Set(["or", "من", "سبيل"]);
    for (const q of QUESTIONS) {
      for (const copied of [q.prompt, q.promptAr].flatMap(printedWords)) {
        if (copied.split(" ").some((w) => homographs.has(w))) continue;
        const r = validateAnswer(q, copied);
        // A near spelling of an answer is dealt with when the site is built (others.ts).
        if (r.status !== "accepted" || r.method === "close") continue;
        expect(r.answer.level, `${q.id}: "${copied}" is in the question → ${r.answer.text}`).toBeLessThanOrEqual(2);
      }
    }
  }, 60_000);

  it("knows the best-known commentaries, and that a singular is not a plural", () => {
    const sharh = QUESTIONS.find((q) => q.id === "books-sharh")!;
    for (const book of ["Fath al-Bari Ibn Hajar", "Fath al-Qadir", "Al-Mughni", "Nayl al-Awtar"]) expect(validateAnswer(sharh, book), book).toMatchObject({ status: "accepted" });
    const plurals = QUESTIONS.find((q) => q.id === "arabic-plurals")!;
    expect(validateAnswer(plurals, "masajid")).toMatchObject({ status: "accepted", answer: { text: "Masajid" } });
    for (const word of ["masjid", "kitab", "hadith", "شيخ"]) expect(validateAnswer(plurals, word), word).toMatchObject({ status: "rejected" });
  });

  it("does not take an answer for another that differs only in an apostrophe or a hamza", () => {
    const particles = QUESTIONS.find((q) => q.id === "arabic-particles")!;
    expect(validateAnswer(particles, "كان")).toMatchObject({ status: "rejected", nearMiss: { text: "Kana" } });
    expect(validateAnswer(particles, "كأن")).toMatchObject({ status: "accepted", answer: { text: "Ka'anna" } });
    const peoples = QUESTIONS.find((q) => q.id === "quran-peoples")!;
    expect(validateAnswer(peoples, "Arab")).toMatchObject({ status: "rejected", nearMiss: { text: "Arabs" } });
    expect(validateAnswer(peoples, "A'rab")).toMatchObject({ status: "accepted", answer: { text: "Bedouins" } });
  });

  it("puts no scholar in a century the rest of the bank says they did not die in", () => {
    const year = (note: string | null) => Number(/\bd\. ?(?:c\. ?)?(\d{2,4})/.exec(note ?? "")?.[1] ?? 0);
    const century = QUESTIONS.filter((q) => /^scholars-died-/.test(q.id));
    const elsewhere = new Map<string, number[]>();
    for (const q of QUESTIONS) {
      if (century.includes(q) || q.id.startsWith("books-")) continue;
      for (const a of q.answers) {
        for (const name of new Set([a.text, a.textAr])) {
          if (name && year(a.note)) elsewhere.set(name, [...(elsewhere.get(name) ?? []), year(a.note)]);
        }
      }
    }
    // The other questions give the year AH or CE: either may agree.
    const agrees = (ah: number, other: number) => Math.abs(other - ah) <= 3 || Math.abs(other - (ah * 0.9702 + 621.6)) <= 3;
    for (const q of century) {
      for (const a of q.answers) {
        const years = [a.text, a.textAr].flatMap((name) => elsewhere.get(name ?? "") ?? []);
        if (years.length) expect(years.some((y) => agrees(year(a.note), y)), `${q.id}: ${a.text} (${a.note}; elsewhere ${years})`).toBe(true);
      }
    }
    for (const q of QUESTIONS) {
      for (const a of q.answers) {
        for (const [, y] of (a.note ?? "").matchAll(/(\d{4}) AH/g)) expect(Number(y), `${q.id}: ${a.text}: ${a.note}`).toBeLessThan(1450);
      }
    }
  });

  it("shows players no working notes: how levels were set, or how a source was read", () => {
    const working = /\bLevels:|summarising tool|verified by the owners/i;
    const shown = QUESTION_BANK.questions.flatMap((q) => [
      { at: q.id, text: q.source },
      { at: q.id, text: q.note },
      ...q.answers.flatMap((a) => [
        { at: `${q.id}/${a.id}`, text: a.source },
        { at: `${q.id}/${a.id}`, text: a.note },
      ]),
    ]);
    expect(shown.filter(({ text }) => text && working.test(text)).map(({ at }) => at)).toEqual([]);
  });

  it("gives every keyword group at least one word to match", () => {
    for (const q of QUESTIONS) {
      for (const item of [...q.answers, ...q.nearMisses]) {
        for (const group of item.keywords ?? []) {
          expect(keywordGroups([group]), `${q.id}: ${group.join(" ")}`).toHaveLength(1);
        }
      }
    }
  });
});

describe("the expanded bank", () => {
  const root = new URL("../../", import.meta.url);
  const read = (path: string) => readFileSync(new URL(path, root), "utf8");

  it("gives every question in play at least 30 distinct answers", () => {
    for (const q of QUESTIONS) {
      expect(q.answers.length, q.id).toBeGreaterThanOrEqual(30);
      // Distinct answers, not spellings: aliases live inside an answer and are not counted.
      expect(new Set(q.answers.map((a) => a.text.toLowerCase())).size, q.id).toBe(q.answers.length);
    }
    const total = QUESTIONS.reduce((n, q) => n + q.answers.length, 0);
    expect(total / QUESTIONS.length).toBeGreaterThanOrEqual(30);
  });

  it("asks every question once, in English and Arabic, with a source", () => {
    expect(new Set(QUESTIONS.map((q) => q.prompt.toLowerCase())).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) {
      expect(q.promptAr, q.id).toMatch(/[؀-ۿ]/);
      expect(q.source, q.id).toBeTruthy();
      expect(["easy", "medium", "hard"], q.id).toContain(q.difficulty);
    }
  });

  it("marks nothing as verified: every question is a draft, and any flagged answer says what to check", () => {
    for (const q of QUESTION_BANK.questions) {
      expect(q.status, q.id).toBe("draft");
      for (const a of q.answers) {
        expect([undefined, "flagged"], `${q.id}/${a.id}`).toContain(a.review);
        if (a.review) expect(a.note, `${q.id}/${a.id}: a flagged answer says what to check`).toBeTruthy();
      }
    }
    // (Every flag was settled by the owners on 18 December 2026; new doubts are flagged with "?".)
  });

  it("keeps retired questions out of play but still able to show old dives", () => {
    const retired = QUESTION_BANK.questions.filter((q) => q.retired);
    expect(retired.length).toBeGreaterThan(0);
    expect(QUESTIONS.some((q) => q.retired)).toBe(false);
    for (const q of retired) expect(getQuestion(q.id), q.id).toBe(q);
    const retiredIds = new Set(retired.map((q) => q.id));
    for (let n = 1; n <= 120; n++) {
      for (const q of dailyQuestions(n)) expect(retiredIds.has(q.id), `dive ${n}: ${q.id}`).toBe(false);
    }
  });

  it("is built from the content files (npm run bank)", () => {
    const { bank, errors } = readBank(
      (f: string) => read(`content/${f}`),
      (f: string) => JSON.parse(read(`content/${f}`))
    );
    expect(errors).toEqual([]);
    expect(serializeBank(bank)).toBe(read("src/data/questions.json"));
  });

  it("gives every answer of every question a level fixed in the content files", () => {
    const { bank, unjudged } = readBank(
      (f: string) => read(`content/${f}`),
      (f: string) => JSON.parse(read(`content/${f}`))
    );
    expect(unjudged).toEqual([]);
    for (const q of bank.questions as Question[]) {
      if (q.retired) continue;
      const levels = new Set(q.answers.map((a) => a.level));
      expect(levels.has(1), `${q.id} has no Layman answer`).toBe(true);
      expect(levels.has(5) || levels.has(6), `${q.id} has nothing rarer than Mufti`).toBe(true);
    }
  });

  it("refuses a content file that repeats an answer", () => {
    const text = [
      "=== test-question",
      "prompt: Name a test answer",
      "ar: اذكر",
      "difficulty: easy",
      "source: Test",
      "answers:",
      "Alpha | ألف | A",
      "Alpha | ألف | A again",
    ].join("\n");
    const { errors } = parseCategoryFile(text, "quran", "test.txt");
    expect(errors.join("\n")).toMatch(/duplicate answer id/);
  });

  it("reads a near miss with its Arabic note, and one without it as before", () => {
    const text = [
      "=== test-question",
      "prompt: Name a test answer",
      "answers:",
      "Alpha | ألف",
      "near:",
      "Beta | Not an alpha. | Bita; Veeta | second+letter; b | ليست ألفًا.",
      "Gamma | Not one either. |  |  | ولا هذه.",
      "Delta | Nor this. | Dalta | fourth",
      "Epsilon | Nor that.",
    ].join("\n");
    const { questions, errors } = parseCategoryFile(text, "quran", "test.txt");
    expect(errors).toEqual([]);
    expect(questions[0].nearMisses).toEqual([
      { text: "Beta", aliases: ["Bita", "Veeta"], note: "Not an alpha.", noteAr: "ليست ألفًا.", keywords: [["second", "letter"], ["b"]] },
      { text: "Gamma", aliases: [], note: "Not one either.", noteAr: "ولا هذه." },
      { text: "Delta", aliases: ["Dalta"], note: "Nor this.", keywords: [["fourth"]] },
      { text: "Epsilon", aliases: [], note: "Nor that." },
    ]);
  });

  it("accepts Arabic script, transliterations, kunyas, nisbahs and other names", () => {
    const answerOf = (id: string, input: string) => {
      const r = validateAnswer(getQuestion(id)!, input);
      return r.status === "accepted" ? r.answer.text : r.status;
    };
    for (const input of ["الرحمن", "Ar-Rahman", "Al-Rahman", "rahman"]) {
      expect(answerOf("quran-names-of-allah", input), input).toBe("Al-Rahman");
    }
    expect(answerOf("sahabah-named-abdullah", "Abu Musa")).toBe("Abu Musa al-Ash'ari");
    expect(answerOf("sahabah-named-abdullah", "Abdullah ibn Qays")).toBe("Abu Musa al-Ash'ari");
    expect(answerOf("scholars-persia-central-asia", "Imam al-Haramayn")).toBe("Al-Juwayni");
    expect(answerOf("scholars-ibn-names", "Avicenna")).toBe("Ibn Sina");
    expect(answerOf("arabic-time-words", "الجمعة")).toBe("Jumu'ah");
    expect(answerOf("history-cities-founded", "Mayrit")).toBe("Madrid");
    // A description is enough where the answer is a saying.
    expect(answerOf("hadith-nawawi-forty", "actions are judged by their intentions")).toBe("Actions are by intentions");
    expect(answerOf("fiqh-legal-maxims", "necessity permits what is forbidden")).toBe("Necessity makes the forbidden permissible");
  });

  it("explains a near miss instead of scoring it", () => {
    const r = validateAnswer(getQuestion("quran-makki-surahs")!, "Al-Baqarah");
    expect(r.status).toBe("rejected");
    if (r.status === "rejected") expect(r.nearMiss?.note).toMatch(/Madani/);
    expect(validateAnswer(getQuestion("quran-makki-surahs")!, "Ya-Sin")).toMatchObject({ status: "accepted" });
  });
});

describe("pickGameQuestions", () => {
  it("picks seven questions from seven different categories", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const picked = pickGameQuestions(QUESTIONS, { random: seededRandom(seed) });
      expect(picked).toHaveLength(7);
      expect(new Set(picked.map((q) => q.id)).size).toBe(7);
      expect(new Set(picked.map((q) => q.category)).size).toBe(7);
    }
  });

  it("is repeatable with a seed", () => {
    const a = pickGameQuestions(QUESTIONS, { random: seededRandom(42) }).map((q) => q.id);
    const b = pickGameQuestions(QUESTIONS, { random: seededRandom(42) }).map((q) => q.id);
    expect(a).toEqual(b);
  });

  it("asks every question once before any comes back, then the one asked longest ago", () => {
    const pool = QUESTIONS.filter((q) => q.category === "sahabah");
    const asked: string[] = [];
    const random = seededRandom(7);
    for (let dive = 0; dive < 20; dive++) {
      for (const q of pickGameQuestions(pool, { random, asked })) {
        const before = asked.lastIndexOf(q.id);
        // A dive's own order is shuffled, so allow for the rest of its seven.
        if (before >= 0) expect(asked.length - before, `${q.id} in dive ${dive + 1}`).toBeGreaterThan(pool.length - 2 * QUESTIONS_PER_GAME);
        asked.push(q.id);
      }
    }
    // The dive that takes the last fresh questions is filled up with old ones and shuffled, so count whole dives.
    const firstRound = Math.ceil(pool.length / QUESTIONS_PER_GAME) * QUESTIONS_PER_GAME;
    expect(new Set(asked.slice(0, firstRound)).size).toBe(pool.length);
  });

  it("does not repeat a question in 50 dives of every category", () => {
    const asked: string[] = [];
    const random = seededRandom(8);
    for (let dive = 0; dive < 50; dive++) asked.push(...pickGameQuestions(QUESTIONS, { random, asked }).map((q) => q.id));
    expect(new Set(asked).size).toBe(asked.length);
  });

  it("does not put questions that nearly ask the same thing in one dive, or soon after each other", () => {
    const [food, plants] = [getQuestion("quran-food")!, getQuestion("quran-plants")!];
    const other = getQuestion("quran-numbers")!;
    for (let seed = 1; seed <= 20; seed++) {
      const random = seededRandom(seed);
      expect(pickGameQuestions([food, plants, other], { random, count: 2 })).toContain(other);
      expect(pickGameQuestions([plants, other], { random, count: 1, asked: [food.id] })).toEqual([other]);
    }
  });

  it("fills from repeated categories when the pool is small", () => {
    const pool = QUESTIONS.filter((q) => q.category === "quran" || q.category === "history");
    const picked = pickGameQuestions(pool, { random: seededRandom(3), count: 4 });
    expect(picked).toHaveLength(4);
  });
});

describe("deeperAnswers", () => {
  it("suggests rarer answers, rarest first, one per grade", () => {
    const prophets = getQuestion("prophets-named-in-quran")!;
    const deeper = deeperAnswers(prophets, "alim");
    expect(deeper.map((a) => questionRarity(prophets).get(a.id)?.grade)).toEqual(["shaykhAlIslam", "muftiAmm", "mufti"]);
    expect(deeperAnswers(prophets, "shaykhAlIslam")).toEqual([]);
    expect(deeperAnswers(prophets, null)).toHaveLength(3);
  });
});

describe("answers borrowed from other questions (include lines)", () => {
  const accepts = (id: string, input: string) => {
    const r = validateAnswer(getQuestion(id)!, input);
    return r.status === "accepted" ? r.answer.text : r.status;
  };

  it("recognises the canonical readers and their transmitters as famous reciters", () => {
    expect(accepts("quran-reciters", "Nafi' al-Madani")).toBe("Nafi'");
    expect(accepts("quran-reciters", "Nafi al Madani")).toBe("Nafi'");
    expect(accepts("quran-reciters", "نافع")).toBe("Nafi'");
    expect(accepts("quran-reciters", "Warsh")).toBe("Warsh");
    expect(accepts("quran-reciters", "Hafs 'an 'Asim")).toBe("Hafs");
    expect(accepts("quran-reciters", "Ibn al-Jazari")).toBe("Ibn al-Jazari");
    // Modern reciters still count.
    expect(accepts("quran-reciters", "Abdul Basit")).toBe("'Abd al-Basit 'Abd al-Samad");
    // The four non-canonical readers count too, as rarer answers (owners' choice, 20 December 2026).
    expect(accepts("quran-reciters", "Hasan al-Basri")).toBe("Al-Hasan al-Basri");
    expect(accepts("quran-reciters", "Ibn Muhaysin")).toBe("Ibn Muhaysin");
    expect(accepts("quran-reciters", "Imam Ahmad ibn Hanbal")).toBe("Ahmad ibn Hanbal");
  });

  it("puts the ten readers and their transmitters at level 4 among reciters, the four further readers at 5", () => {
    const level = (text: string) => getQuestion("quran-reciters")!.answers.find((a) => a.text === text)?.level;
    expect([level("Hafs"), level("Nafi'"), level("Ruways"), level("Khalaf al-Bazzar")]).toEqual([4, 4, 4, 4]);
    expect([level("Al-Hasan al-Basri"), level("Ibn Muhaysin"), level("Al-Yazidi"), level("Al-A'mash")]).toEqual([5, 5, 5, 5]);
    expect(level("Ahmad ibn Hanbal")).toBe(6);
  });

  it("accepts books from all four schools as fiqh books", () => {
    expect(accepts("books-fiqh", "Tuhfat al-Fuqaha")).toBe("Tuhfat al-Fuqaha'");
    expect(accepts("books-fiqh", "Mukhtasar al-Khiraqi")).toBe("Mukhtasar al-Khiraqi");
    expect(accepts("books-fiqh", "Al-Mi'yar al-Mu'rib")).toBe("Al-Mi'yar al-Mu'rib");
    expect(accepts("books-fiqh", "Kifayat al-Akhyar")).toBe("Kifayat al-Akhyar");
    expect(accepts("books-fiqh", "الإنصاف")).toBe("Al-Insaf");
    // Each school's own question keeps other schools' books out.
    expect(accepts("books-hanafi", "Al-Mughni")).toBe("rejected");
    expect(accepts("books-maliki", "Al-Muwatta")).toBe("Al-Muwatta'");
  });

  it("makes borrowed answers rare in the question that borrows them, and marks where they came from", () => {
    const content = import.meta.glob("../../content/*.txt", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const sameKind = new Set(Object.values(content).flatMap((text) => text.split(/^=== /m).slice(1).filter((q) => /^include:.*=own/m.test(q)).map((q) => q.split("\n", 1)[0].trim())));
    expect(sameKind.size).toBeGreaterThan(20);
    for (const q of QUESTIONS) {
      for (const a of q.answers.filter((x) => x.from)) {
        const source = getQuestion(a.from!)?.answers.find((s) => s.id === a.id);
        expect(source, `${q.id}/${a.id} from ${a.from}`).toBeDefined();
        // These two grade each borrowed book themselves (`@id=level` in their include).
        if (["books-fiqh", "books-sharh"].includes(q.id)) continue;
        // A wider question of the same kind (`=own`, `=own+1`) keeps the source's level or goes one rarer.
        if (sameKind.has(q.id)) expect(a.level === 2 || [0, 1].includes(a.level - source!.level) || a.level >= 5, `${q.id}/${a.id}: ${a.level} from ${source!.level}`).toBe(true);
        else expect(a.level, `${q.id}/${a.id}`).toBeGreaterThanOrEqual(4);
      }
    }
    const reciters = getQuestion("quran-reciters")!;
    expect(reciters.answers.filter((a) => a.from === "quran-qurra")).toHaveLength(28);
  });
});
