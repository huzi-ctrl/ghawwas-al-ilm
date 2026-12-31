import { rarityOf } from "./rarity";
import { describe, expect, it } from "vitest";
import { getQuestion, QUESTIONS, type Question } from "./questions";
import { editDistance, suggestAnswer, validateAnswer } from "./validation";

function q(id: string): Question {
  const question = getQuestion(id);
  if (!question) throw new Error(`missing question ${id}`);
  return question;
}

/** Text of the accepted answer, or null when rejected. */
function accepted(questionId: string, input: string): string | null {
  const r = validateAnswer(q(questionId), input);
  return r.status === "accepted" ? r.answer.text : null;
}

describe("transliteration and script variants", () => {
  it("treats Ibn Aqil, Ibn 'Aqil and ابن عقيل as one answer", () => {
    for (const input of ["Ibn Aqil", "Ibn 'Aqil", "ibn ʿaqīl", "IBN AQEEL", "ابن عقيل", "ابنُ عَقِيلٍ"]) {
      expect(accepted("scholars-hanbali", input), input).toBe("Ibn 'Aqil");
    }
  });

  it("folds common spelling variants", () => {
    const cases: [string, string, string][] = [
      ["scholars-hanbali", "Ibn Taimiyya", "Ibn Taymiyyah"],
      ["scholars-hanbali", "ibn taymiya", "Ibn Taymiyyah"],
      ["scholars-hanbali", "Shaykh al-Islam Ibn Taymiyyah", "Ibn Taymiyyah"],
      ["sahabah-ten-promised", "Usman", "'Uthman ibn 'Affan"],
      ["sahabah-ten-promised", "Othman bin Affan", "'Uthman ibn 'Affan"],
      ["sahabah-ten-promised", "Abdur-Rahman bin Auf", "'Abd al-Rahman ibn 'Awf"],
      ["sahabah-ten-promised", "Abdul Rahman ibn Awf", "'Abd al-Rahman ibn 'Awf"],
      ["sahabah-ten-promised", "abdurrahman ibn awf", "'Abd al-Rahman ibn 'Awf"],
      ["sahabah-ten-promised", "Ali bin Abu Talib", "'Ali ibn Abi Talib"],
      ["sahabah-ten-promised", "Saeed bin Zaid", "Sa'id ibn Zayd"],
      ["sahabah-ten-promised", "Sa'd b. Abi Waqqas", "Sa'd ibn Abi Waqqas"],
      ["prophets-named-in-quran", "Mohammed", "Muhammad"],
      ["prophets-named-in-quran", "Prophet Musa (AS)", "Musa"],
      ["prophets-named-in-quran", "Muhammad ﷺ", "Muhammad"],
      ["prophets-named-in-quran", "Daud", "Dawud"],
      ["prophets-named-in-quran", "Zulkifl", "Dhul-Kifl"],
      ["prophets-named-in-quran", "Noah", "Nuh"],
      ["quran-surahs", "Surah Al-Baqarah", "Al-Baqarah"],
      ["quran-surahs", "surat al baqara", "Al-Baqarah"],
      ["quran-surahs", "Yaseen", "Ya-Sin"],
      ["quran-surahs", "The Cow", "Al-Baqarah"],
      ["quran-surahs", "سورة البقرة", "Al-Baqarah"],
      ["quran-surahs", "الإخلاص", "Al-Ikhlas"],
      ["quran-surahs", "الاخلاص", "Al-Ikhlas"],
      ["quran-surahs", "Kauthar", "Al-Kawthar"],
      ["quran-surahs", "kausar", "Al-Kawthar"],
      ["history-umayyad-caliphs", "Umar bin Abdul Aziz", "'Umar ibn 'Abd al-'Aziz"],
      ["history-umayyad-caliphs", "Umar ibn Abd al-Aziz", "'Umar ibn 'Abd al-'Aziz"],
      ["history-dynasties", "The Ottoman Empire", "Ottoman"],
      ["history-dynasties", "Seljuq", "Seljuk"],
      ["history-dynasties", "Umayyad Caliphate of Cordoba", "Caliphate of Córdoba"],
      ["history-ghazawat", "Battle of Uhud", "Uhud"],
      ["history-ghazawat", "Bani Nadir", "Banu al-Nadir"],
      ["history-ghazawat", "غزوة بدر", "Badr"],
      ["fiqh-madhhabs", "Shafi'i", "Shafi'i"],
      ["fiqh-madhhabs", "shafiee", "Shafi'i"],
      ["fiqh-madhhabs", "Hanafi madhhab", "Hanafi"],
      ["geography-caliphate-capitals", "Constantinople", "Istanbul"],
      ["geography-quran-places", "Mecca", "Makkah"],
      ["geography-quran-places", "Mount Judi", "Mount Judi"],
    ];
    for (const [question, input, expected] of cases) {
      expect(accepted(question, input), `${question}: ${input}`).toBe(expected);
    }
  });

  it("keeps different people with similar names apart", () => {
    expect(accepted("sahabah-ten-promised", "Sa'd")).toBe("Sa'd ibn Abi Waqqas");
    expect(accepted("sahabah-ten-promised", "Sa'id")).toBe(null);
    expect(accepted("sahabah-ten-promised", "Said ibn Zayd")).toBe("Sa'id ibn Zayd");
    expect(accepted("scholars-hanbali", "Ibn al-Jawzi")).toBe("Ibn al-Jawzi");
    expect(accepted("scholars-hanbali", "Ibn Qayyim al-Jawziyyah")).toBe("Ibn al-Qayyim");
    expect(accepted("scholars-hanbali", "Ibn Hazm")).toBe(null);
    expect(accepted("scholars-hanbali", "Ibn Baz")).toBe("'Abd al-'Aziz ibn Baz");
    expect(accepted("quran-surahs", "Nuh")).toBe("Nuh");
    expect(accepted("quran-surahs", "Nun")).toBe("Al-Qalam");
    expect(accepted("fiqh-chapters", "Siyar")).toBe("Siyar");
    expect(accepted("prophets-family", "Imam Jafar Sadiq")).toBe("Ja'far al-Sadiq");
    expect(accepted("prophets-family", "Talib")).toBe("Talib ibn Abi Talib");
    for (const q of ["prophets-family", "prophets-family-tree"]) expect(validateAnswer(getQuestion(q)!, "Abu Jahl").status).toBe("rejected");
    expect(accepted("arabic-family", "ظئر")).toBe("Zi'r (foster parent through nursing)");
    expect(accepted("arabic-family", "Sihr")).toBe("Sihr (in-law)");
    expect(accepted("arabic-family", "صهر")).toBe("Sihr (in-law)");
    expect(accepted("fiqh-chapters", "السير")).toBe("Siyar");
    expect(accepted("fiqh-chapters", "Siyam")).toBe("Sawm");
    expect(accepted("fiqh-chapters", "Sariqah")).toBe("Sariqah");
    expect(accepted("fiqh-chapters", "Sharikah")).toBe("Sharikah");
    expect(accepted("fiqh-chapters", "Ikrah")).toBe("Ikrah");
    expect(accepted("fiqh-chapters", "Iqrar")).toBe("Iqrar");
    expect(accepted("quran-surahs", "An-Nas")).toBe("An-Nas");
    expect(accepted("quran-surahs", "An-Nisa")).toBe("An-Nisa");
  });

  it("reads regnal numbers", () => {
    expect(accepted("history-umayyad-caliphs", "Yazid")).toBe("Yazid I");
    expect(accepted("history-umayyad-caliphs", "Yazid II")).toBe("Yazid II");
    expect(accepted("history-umayyad-caliphs", "yazid 3")).toBe("Yazid III");
    expect(accepted("history-umayyad-caliphs", "Yazid the Third")).toBe("Yazid III");
    expect(accepted("history-umayyad-caliphs", "Marwan 2")).toBe("Marwan II");
    expect(accepted("history-umayyad-caliphs", "Yazid IV")).toBe(null);
  });
});

describe("typos and plurals", () => {
  it("accepts small typos as close matches", () => {
    const r = validateAnswer(q("hadith-collections"), "Sahih al-Bukahri");
    expect(r.status).toBe("accepted");
    if (r.status === "accepted") {
      expect(r.answer.text).toBe("Sahih al-Bukhari");
      expect(r.method).toBe("close");
    }
    expect(accepted("quran-surahs", "Al-Mumtahina")).toBe("Al-Mumtahanah");
    expect(accepted("prophets-named-in-quran", "Zakariyyah")).toBe("Zakariyya");
  });

  it("does not stretch short names into other answers", () => {
    expect(accepted("prophets-named-in-quran", "Huda")).toBe(null);
    expect(accepted("quran-surahs", "Nas")).toBe("An-Nas");
    expect(accepted("quran-surahs", "Naz")).toBe(null);
  });

  it("asks for the author when a bare book name is shared, without judging it wrong", () => {
    for (const id of ["books-fiqh", "books-hanafi"]) {
      const r = validateAnswer(q(id), "al mabsut");
      expect(r.status).toBe("ambiguous");
      if (r.status === "ambiguous") expect(r.answers.map((a) => a.text).sort()).toEqual(["Al-Asl", "Al-Mabsut"]);
    }
  });

  it("accepts the author-qualified forms of a shared book name", () => {
    expect(accepted("books-fiqh", "Mabsut al-Sarakhsi")).toBe("Al-Mabsut");
    expect(accepted("books-fiqh", "al mabsut al-sarakhsi")).toBe("Al-Mabsut");
    expect(accepted("books-fiqh", "Al-Mabsut of al-Shaybani")).toBe("Al-Asl");
    expect(accepted("books-fiqh", "Al-Asl")).toBe("Al-Asl");
  });

  it("still refuses a swapped word where no answer of that name exists", () => {
    // books-maliki has no Mukhtasar al-Karkhi, so this must not fall back to Jami' al-Ummahat.
    expect(validateAnswer(q("books-maliki"), "Mukhtasar al-Karkhi").status).not.toBe("accepted");
    expect(accepted("hadith-collections", "Musnad al-Shaiyyin")).not.toBe("Musnad al-Shafi'i");
  });

  it("keeps ordinary one-letter slips in multi-word names", () => {
    expect(accepted("quran-qurra", "Ibn Kathir al-Mkki")).toBe("Ibn Kathir al-Makki");
    expect(accepted("quran-tajwid", "Idgham shaawi")).toBe("Idgham shafawi");
    expect(accepted("quran-plants", "Boiing water (hamim)")).toBe("Boiling water (hamim)");
    expect(accepted("quran-ulum-terms", "Al-ahruf al-sb'ah")).toBe("Al-ahruf al-sab'ah");
    expect(accepted("quran-paradise-and-hell", "Jannat al-M'wa")).toBe("Jannat al-Ma'wa");
  });

  it("accepts nearly every one-letter slip across the bank", () => {
    // For each multi-word English answer, drop one letter from the middle of its longest word.
    // Before the word-by-word rule 5,819 of 6,195 such slips were accepted (93.9%); keep it there.
    let total = 0;
    let ok = 0;
    for (const question of QUESTIONS) {
      for (const a of question.answers) {
        const words = a.text.split(/\s+/);
        if (words.length < 2 || /[\u0600-\u06FF]/.test(a.text)) continue;
        let li = 0;
        words.forEach((w, i) => {
          if (w.length > words[li].length) li = i;
        });
        const w = words[li];
        if (w.length < 3) continue;
        const m = Math.floor(w.length / 2);
        words[li] = w.slice(0, m) + w.slice(m + 1);
        total++;
        const r = validateAnswer(question, words.join(" "));
        if (r.status === "accepted" && r.answer.id === a.id) ok++;
      }
    }
    expect(total).toBeGreaterThan(1000);
    expect(ok / total).toBeGreaterThanOrEqual(0.935);
  }, 60_000); // walks the whole bank (over 10,000 answers): slow on CI runners

  it("does not let a long name spend its typos on the word that tells books apart", () => {
    // "Mukhtasar al-Karkhi" (Hanafi) is a different book from "Mukhtasar al-Far'i" (Jami' al-Ummahat).
    expect(accepted("books-fiqh", "Mukhtasar al-Karkhy")).toBe("Mukhtasar al-Karkhi");
    expect(accepted("books-fiqh", "Mukhtasar Al Karkhi")).not.toBe("Jami' al-Ummahat");
    expect(accepted("books-fiqh", "Mukhtasar Al Karkhi")).toBe("Mukhtasar al-Karkhi");
    expect(accepted("books-fiqh", "Mukhtasar al-Far'i")).toBe("Jami' al-Ummahat");
    expect(accepted("books-fiqh", "Mukhtasar al-Quduri")).toBe("Mukhtasar al-Quduri");
    expect(accepted("books-fiqh", "Mukhtasar al-Qudori")).toBe("Mukhtasar al-Quduri");
  });

  it("keeps lost fiqh books at the rarest level", () => {
    expect(validateAnswer(q("books-maliki"), "Asadiyya")).toMatchObject({ status: "accepted", answer: { level: 6 } });
    expect(validateAnswer(q("books-shafii"), "al hujja")).toMatchObject({ status: "accepted", answer: { level: 6 } });
    expect(validateAnswer(q("books-hanbali"), "al-Shafi fi al-fiqh")).toMatchObject({ status: "accepted", answer: { level: 6 } });
    expect(validateAnswer(q("books-hanafi"), "Mukhtasar al-Quduri")).toMatchObject({ status: "accepted", answer: { level: 1 } });
  });

  it("grades the fiqh books by curriculum and authority", () => {
    const level = (input: string) => {
      const r = validateAnswer(q("books-fiqh"), input);
      return r.status === "accepted" ? r.answer.level : null;
    };
    expect(level("Nur al-Idah")).toBe(1); // a first primer, borrowed from the Hanafi list
    expect(level("Fath al-Qarib")).toBe(2);
    expect(level("Fath al-Qadir")).toBe(2); // taught with al-Hidayah in the Dars-i Nizami
    expect(level("Al-Hidayah")).toBe(2);
    expect(level("Al-Siyar al-Kabir")).toBe(3);
    expect(level("Radd al-Muhtar")).toBe(2); // an owner approved 2 on 29 December: known far outside the Hanafi madhhab
    expect(level("Al-'Utbiyyah")).toBe(6);
    // Deobandi fatwa collections are known to most students in that curriculum
    expect(level("Fatawa Rashidiyyah")).toBe(2);
    expect(level("Imdad al-Fatawa")).toBe(2);
    expect(level("Kifayat al-Mufti")).toBe(2);
    expect(level("Fatawa Mahmudiyyah")).toBe(2);
    expect(level("Ahsan al-Fatawa")).toBe(2);
    expect(level("Fatawa Dar al-'Ulum Deoband")).toBe(2);
  });

  it("accepts plurals of English answers", () => {
    expect(accepted("arabic-english-loanwords", "jars")).toBe("Jar");
    expect(accepted("quran-animals", "flies")).toBe("Fly");
    expect(accepted("quran-animals", "mosquitoes")).toBe("Mosquito / gnat");
    expect(validateAnswer(q("quran-animals"), "whales")).toMatchObject({ status: "accepted", method: "spelling" });
  });

  it("accepts an article typed without a hyphen", () => {
    expect(accepted("quran-surahs", "alfatiha")).toBe("Al-Fatihah");
    expect(accepted("quran-surahs", "Ashshams")).toBe("Ash-Shams");
    expect(accepted("quran-surahs", "annas")).toBe("An-Nas");
    expect(accepted("quran-surahs", "arrahman")).toBe("Ar-Rahman");
    expect(accepted("quran-surahs", "Alkahf")).toBe("Al-Kahf");
    expect(accepted("arabic-english-loanwords", "Algebra")).toBe("Algebra");
  });

  it("does not accept a common name as a technical term", () => {
    expect(accepted("hadith-terms", "Ali")).toBe(null);
    expect(accepted("hadith-terms", "isnad aali")).toBe("Isnad 'ali (high chain)");
  });
});

describe("keywords", () => {
  it("accepts a description that contains an answer's keywords", () => {
    expect(accepted("hadith-destructive-sins", "associating partners with Allah")).toBe("Associating partners with Allah (shirk)");
    expect(accepted("hadith-destructive-sins", "eating the wealth of orphans")).toBe("Consuming an orphan's wealth");
    expect(accepted("fiqh-ihram-prohibitions", "putting on cologne")).toBe("Wearing perfume");
    expect(accepted("fiqh-conditions-of-salah", "you must face the qibla")).toBe("Facing the qiblah");
    expect(validateAnswer(q("hadith-seven-shaded"), "someone who gives sadaqa secretly")).toMatchObject({
      status: "accepted",
      method: "keyword",
    });
  });

  it("needs every word of a group", () => {
    expect(accepted("hadith-signs-of-the-hour", "a landslide in the east")).toBe("A landslide in the east");
    expect(accepted("hadith-signs-of-the-hour", "a landslide in the west")).toBe("A landslide in the west");
    expect(accepted("hadith-signs-of-the-hour", "the east")).toBeNull();
  });

  it("prefers the answer that explains more of the input", () => {
    expect(accepted("fiqh-hajj-rites", "ghusl before ihram")).toBe("Taking a bath before ihram");
    expect(accepted("fiqh-hajj-rites", "entering ihram")).toBe("Ihram");
  });

  it("lets a near miss's qualifying words win over an answer's keywords", () => {
    const r = validateAnswer(q("fiqh-fast-breakers"), "eating by accident");
    expect(r.status).toBe("rejected");
    expect(r.status === "rejected" && r.nearMiss?.note).toMatch(/forgetfulness/);
    expect(validateAnswer(q("fiqh-fast-breakers"), "vomiting unintentionally")).toMatchObject({ status: "rejected" });
    expect(accepted("fiqh-fast-breakers", "eating food on purpose")).toBe("Eating");
    expect(accepted("fiqh-fast-breakers", "making yourself vomit")).toBe("Deliberate vomiting");
  });

  it("does not use keywords for strict questions or Arabic-only input", () => {
    expect(accepted("arabic-sun-letters", "the letter shin")).toBe("Shin");
    expect(accepted("fiqh-fast-breakers", "طعام")).toBeNull();
  });
});

describe("names that look like stopwords", () => {
  it("keeps a name that is only an article-like word", () => {
    expect(accepted("quran-destroyed-peoples", "'Ad")).toBe("'Ad");
    expect(accepted("quran-destroyed-peoples", "Aad")).toBe("'Ad");
  });

  it("checks near misses before plural forms", () => {
    // Surah 23 is a near miss here; surah 40 is also called "The Believer".
    expect(validateAnswer(q("quran-muqattaat"), "The Believers")).toMatchObject({ status: "rejected" });
    expect(accepted("quran-muqattaat", "The Believer")).toBe("Ghafir");
  });

  it("reads bare regnal names as the best-known holder", () => {
    expect(accepted("history-ottoman-sultans", "Suleiman")).toBe("Suleiman I");
    expect(accepted("history-ottoman-sultans", "Mehmet")).toBe("Mehmed II");
    expect(accepted("history-ottoman-sultans", "Murad IV")).toBe("Murad IV");
  });
});

describe("grades and points", () => {
  it("scores by the matched answer's grade", () => {
    const common = validateAnswer(q("prophets-named-in-quran"), "Musa");
    const rare = validateAnswer(q("prophets-named-in-quran"), "Dhul Kifl");
    expect(common).toMatchObject({ status: "accepted", grade: "talib", points: 10 });
    expect(rare).toMatchObject({ status: "accepted", grade: "shaykhAlIslam", points: 100 });
  });

  it("awards the better-known answer when a spelling fits two letters", () => {
    // "ta" could be ت or ط: it scores as whichever is better known; ط and "Ṭā'" name ط itself.
    const letters = q("arabic-letters");
    const taa = letters.answers.find((a) => a.textAr === "ت")!;
    const ttaa = letters.answers.find((a) => a.textAr === "ط")!;
    const better = taa.level <= ttaa.level ? taa : ttaa;
    expect(validateAnswer(letters, "ta")).toMatchObject({ status: "accepted", grade: rarityOf(better).grade });
    expect(validateAnswer(letters, "ط")).toMatchObject({ status: "accepted", answer: { textAr: "ط" }, grade: rarityOf(ttaa).grade });
    expect(validateAnswer(letters, "Ṭā'")).toMatchObject({ status: "accepted", answer: { textAr: "ط" } });
  });

  it("is strict about Arabic letter names", () => {
    expect(validateAnswer(q("arabic-letters"), "Ghayn")).toMatchObject({ status: "accepted" });
    expect(validateAnswer(q("arabic-letters"), "Ghan").status).toBe("rejected");
  });
});

describe("rejections", () => {
  it("rejects wrong answers and explains known near-misses", () => {
    const luqman = validateAnswer(q("prophets-named-in-quran"), "Luqman");
    expect(luqman.status).toBe("rejected");
    if (luqman.status === "rejected") expect(luqman.nearMiss?.text).toBe("Luqman");

    const kathir = validateAnswer(q("scholars-hanbali"), "Ibn Kathir");
    expect(kathir.status).toBe("rejected");
    if (kathir.status === "rejected") expect(kathir.nearMiss?.note).toMatch(/Shafi'i/);

    expect(validateAnswer(q("quran-animals"), "Cat")).toMatchObject({ status: "rejected", nearMiss: { text: "Cat" } });
    expect(validateAnswer(q("quran-animals"), "Penguin")).toEqual({ status: "rejected", nearMiss: null });
  });

  it("does not take one Companion's Arabic kunya for a slip of another's", () => {
    const only = { ...q("sahabah-badr"), answers: q("sahabah-badr").answers.filter((a) => a.id === "abu-bakr-al-siddiq") };
    expect(only.answers).toHaveLength(1);
    expect(validateAnswer(only, "أبو بكر").status).toBe("accepted");
    expect(validateAnswer(only, "أبو بكرة").status).toBe("rejected");
  });

  it("treats blank input as empty and stopwords alone as wrong", () => {
    expect(validateAnswer(q("quran-surahs"), "   ").status).toBe("empty");
    expect(validateAnswer(q("quran-surahs"), "surah").status).toBe("rejected");
    expect(validateAnswer(q("quran-surahs"), "the").status).toBe("rejected");
  });
});

describe("editDistance", () => {
  it("counts insertions, deletions, substitutions and transpositions", () => {
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("tirmidih", "tirmidhi")).toBe(1);
    expect(editDistance("abc", "abc")).toBe(0);
    expect(editDistance("abcdef", "uvwxyz", 2)).toBe(3);
  });
});

describe("fuller forms and honorifics", () => {
  const q = (id: string) => getQuestion(id)!;
  const id = (qid: string, input: string) => {
    const r = validateAnswer(q(qid), input);
    return r.status === "accepted" ? r.answer.id : r.status;
  };

  it("accepts Nafi' al-Madani as a famous reciter, in English and Arabic, with or without titles", () => {
    for (const input of ["Nafi' al-Madani", "Nafi al Madani", "Imam Nafi'", "نافع المدني", "الإمام نافع", "Imam Nafi' al-Madani (rahimahullah)", "نافع رحمه الله"]) {
      expect(id("quran-reciters", input), input).toBe("nafi");
    }
  });

  it("accepts a nisba the answer's own entry mentions", () => {
    expect(id("quran-reciters", "ابن كثير المكي")).toBe("ibn-kathir-al-makki");
    expect(id("quran-reciters", "Shaykh Hamzah al-Kufi")).toBe("hamzah-al-zayyat");
  });

  it("accepts the full title of a listed book", () => {
    const r = validateAnswer(q("books-fiqh"), "Al-Hawi al-Kabir fi Fiqh Madhhab al-Imam al-Shafi'i");
    expect(r.status).toBe("accepted");
    if (r.status === "accepted") {
      expect(r.answer.text).toBe("Al-Hawi al-Kabir");
      expect(r.method).toBe("fuller");
    }
  });

  it("does not drop a title that changes who is meant", () => {
    const prophets = getQuestion("prophets-named-in-quran")!;
    expect(validateAnswer(prophets, "Ahmad").status).toBe("accepted");
    expect(validateAnswer(prophets, "Imam Ahmad").status).not.toBe("accepted");
  });

  it("does not treat a different person who shares a first name as the listed one", () => {
    const badr = q("sahabah-badr");
    const umar = badr.answers.find((a) => a.text === "'Umar ibn al-Khattab")!;
    expect(validateAnswer(badr, "Umar").status).toBe("accepted");
    const r = validateAnswer(badr, "Umar al-Mukhtar");
    expect(r.status === "accepted" && r.answer.id === umar.id).toBe(false);
  });

  it("accepts al-Kawthari however much of his name is given, with or without a title", () => {
    for (const qid of ["scholars-hanafi", "scholars-modern"]) {
      for (const input of ["Kawthari", "al kawthari", "Kausari", "Zahid al-Kawthari", "Muhammad Zahid al-Kawthari", "Allama Zahid al-Kawthari", "Imam al-Kawthari", "الكوثري", "زاهد الكوثري"]) {
        expect(validateAnswer(q(qid), input).status, `${qid}: ${input}`).toBe("accepted");
      }
    }
  });

  it("accepts given names before a listed name, and a trailing part of a listed name", () => {
    const r1 = validateAnswer(q("scholars-modern"), "Muhammad Rashid Rida");
    expect(r1.status === "accepted" && r1.answer.text).toBe("Rashid Rida");
    const r2 = validateAnswer(q("scholars-modern"), "Zakariyya Kandhlawi");
    expect(r2.status === "accepted" && r2.answer.text).toBe("Muhammad Zakariyya Kandhlawi");
  });

  it("does not take a book, a son or a different man of the same nisba for a listed person", () => {
    // A book named after him is not the man; "Hafiz al-Din al-Nasafi" is not Najm al-Din al-Nasafi.
    const notPerson = (qid: string, input: string, text: string) => {
      const r = validateAnswer(q(qid), input);
      expect(r.status === "accepted" && r.answer.text === text, `${qid}: ${input}`).toBe(false);
    };
    notPerson("scholars-hanbali", "Musnad Ahmad ibn Hanbal", "Ahmad ibn Hanbal");
    notPerson("scholars-creed", "Hafiz al-Din al-Nasafi", "Najm al-Din al-Nasafi");
    notPerson("sahabah-badr", "'Abd Allah ibn 'Umar ibn al-Khattab", "'Umar ibn al-Khattab");
    // Book questions are not matched by parts of names at all.
    notPerson("hadith-collections", "Sharh Sahih Muslim", "Sahih Muslim");
  });
});

describe("did you mean", () => {
  /** The suggestion for an answer that matching alone rejects, or null. */
  function suggested(questionId: string, input: string): string | null {
    const question = q(questionId);
    const r = validateAnswer(question, input);
    expect(r.status === "rejected" && r.nearMiss === null, `${input} should not match on its own`).toBe(true);
    return suggestAnswer(question, input)?.text ?? null;
  }

  it("suggests the name a player probably meant, word by word", () => {
    expect(suggested("sahabah-ten-promised", "Umar Khatab")).toBe("'Umar ibn al-Khattab");
    expect(suggested("sahabah-ten-promised", "Uthmaan Afan")).toBe("'Uthman ibn 'Affan");
    expect(suggested("sahabah-ten-promised", "Abdurahman Auff")).toBe("'Abd al-Rahman ibn 'Awf");
    expect(suggested("sahabah-ten-promised", "Saad Waqas")).toBe("Sa'd ibn Abi Waqqas");
    expect(suggested("sahabah-named-abdullah", "Abdullah Masood")).toBe("'Abdullah ibn Mas'ud");
    expect(suggested("hadith-women-narrators", "Zaynab Jahsh")).toBe("Zaynab bint Jahsh");
    expect(suggested("hadith-collections", "Sahih Hibban")).toBe("Sahih Ibn Hibban");
  });

  it("never offers a different person who shares most of the name", () => {
    expect(suggested("sahabah-badr", "'Abdullah ibn Zayd")).toBe(null);
    expect(suggested("sahabah-martyrs", "'Uthman ibn Maz'un")).toBe(null);
    expect(suggested("sahabah-first-muslims", "Abu Bakrah")).toBe(null);
    expect(suggested("sahabah-martyrs", "Abu Hurayrah")).toBe(null);
    expect(suggested("prophets-named-in-quran", "Mahmood")).toBe(null);
  });

  it("stays quiet for single words and unrelated text", () => {
    expect(suggested("quran-surahs", "Locust")).toBe(null);
    expect(suggested("sahabah-ten-promised", "random words here")).toBe(null);
  });

  it("does not offer a known wrong answer", () => {
    const question = q("sahabah-ten-promised");
    for (const n of question.nearMisses) {
      const s = suggestAnswer(question, n.text);
      if (s) expect(question.answers).toContain(s);
    }
  });
});

describe("found in play, 16 December 2026", () => {
  it("splits the article joined to the word before it: Yawmul Fasl", () => {
    expect(accepted("quran-day-of-judgement", "Yawmul Fasl")).toBe("Yawm al-Fasl");
    expect(accepted("quran-day-of-judgement", "Yawm Ul Fasl")).toBe("Yawm al-Fasl");
    expect(accepted("quran-day-of-judgement", "Yawmul Qiyamah")).toBe("Yawm al-Qiyamah");
  });

  it("keeps Bukrah (early morning) apart from Ghadan (tomorrow)", () => {
    expect(accepted("arabic-time-words", "Bukrah")).toBe("Bukrah");
    expect(accepted("arabic-time-words", "bukra")).toBe("Bukrah");
    expect(accepted("arabic-time-words", "Ghadan")).toBe("Ghadan");
    expect(accepted("arabic-time-words", "subh")).toBe("Subh");
  });

  it("explains that several books are called al-Maghazi, and accepts them by author", () => {
    const r = validateAnswer(q("books-sirah"), "Maghazi");
    expect(r.status === "rejected" && r.nearMiss?.text).toBe("Al-Maghazi");
    expect(accepted("books-sirah", "Maghazi Waqidi")).toBe("Al-Maghazi of al-Waqidi");
    expect(accepted("books-sirah", "Maghazi of Ibn Ishaq")).toBe("Sirat Ibn Ishaq");
  });
});

describe("found in play, 17 December 2026 (bug hunt)", () => {
  it("reads a name after the article as a name, even one that looks like an article: 'Amr ibn al-'As", () => {
    for (const typed of ["Amr bin al-Aas", "Amr ibn al-Aas", "Amr bin al Aas", "Amr ibn Aas", "Amr bin al-As"]) {
      expect(accepted("history-commanders", typed), typed).toBe("'Amr ibn al-'As");
      expect(accepted("sahabah-governors", typed), typed).toBe("'Amr ibn al-'As");
    }
  });

  it("accepts Muhammed bin Maslamah, a veteran of Badr", () => {
    expect(accepted("sahabah-badr", "Muhammed bin Maslamah")).toBe("Muhammad ibn Maslamah");
  });

  it("drops the Arabic word for prayer as it drops 'Salat': صلاة الاستسقاء", () => {
    expect(accepted("fiqh-voluntary-prayers", "صلاة الاستسقاء")).toBe("Istisqa' (prayer for rain)");
  });

  it("does not settle the ambiguous 'Tahdhib' on one of the Tahdhib books", () => {
    expect(accepted("books-rijal", "Tahdhib")).toBeNull();
    expect(accepted("books-rijal", "Tahdhib al-Tahdhib")).toBe("Tahdhib al-Tahdhib");
  });
});

describe("Islamic months at level 1", () => {
  it("gives every listed month level 1, however it is typed", () => {
    const question = q("hadith-numbers-times");
    const typed: Record<string, string> = {
      Muharram: "Muharram",
      Safar: "Safar",
      "Rabi al-Awwal": "Rabi' al-Awwal",
      "Jumada al-Ula": "Jumada",
      "Jumada al-Akhirah": "Jumada",
      Rajab: "Rajab",
      Shaban: "Sha'ban",
      Ramadan: "Ramadan",
      Shawwal: "Shawwal",
      شوال: "Shawwal",
      "Dhul Qadah": "Dhu al-Qa'dah",
      "Dhul Hijjah": "Dhu al-Hijjah",
    };
    for (const [input, text] of Object.entries(typed)) {
      expect(accepted("hadith-numbers-times", input), input).toBe(text);
      expect(question.answers.find((a) => a.text === text)?.level, text).toBe(1);
    }
    expect(accepted("hadith-numbers-times", "Six days of Shawwal")).toBe("Six days of Shawwal");
    expect(accepted("hadith-numbers-times", "Rabi al-Thani")).not.toBe("Rabi' al-Awwal");
  });

  it("gives all twelve months level 1 in the Arabic time words question", () => {
    const question = q("arabic-time-words");
    const months = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Akhir", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab",
      "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
    for (const text of months) {
      expect(accepted("arabic-time-words", text), text).toBe(text);
      expect(question.answers.find((a) => a.text === text)?.level, text).toBe(1);
    }
  });
});
