// The question bank's source format (content/*.txt), shared by the build script and the tests.
// See content/README.md for the format.

/**
 * Familiarity levels are judged, once, for every answer: a line "level: N" in a question's
 * answers puts every answer after it (until the next level line) at level N, from 1 (an answer
 * almost anyone could give) to 6 (specialists only). The game turns level N into the Nth grade
 * (src/lib/rarity.ts) and never changes it.
 *
 * A question with no level lines has not been judged yet: its answers get provisional levels
 * from their order (best known first) and the build lists it as unjudged.
 */
export const PROVISIONAL_SHARES = [0.08, 0.12, 0.2, 0.2, 0.2, 0.2];

/** Answers borrowed from another question are at least this rare (INCLUDED_ANSWER_MIN_LEVEL). */
export const INCLUDED_MIN_LEVEL = 5;

const LEVEL_LINE = /^level:\s*([1-6])$/;

export function levelForPosition(index, count) {
  const at = index / count;
  let edge = 0;
  for (let l = 0; l < PROVISIONAL_SHARES.length; l++) {
    edge += PROVISIONAL_SHARES[l];
    if (at < edge - 1e-9) return l + 1;
  }
  return PROVISIONAL_SHARES.length;
}

/** Retired questions were saved with the six old tiers; this is the level each one reads as (as LEGACY_TIER_GRADE). */
export const LEGACY_TIER_LEVEL = { plankton: 2, tooClever: 2, schooler: 3, rare: 4, deepCut: 5, oneInAKrillion: 6 };

export function slug(text) {
  return (
    text
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/\(.*?\)/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "answer"
  );
}

const list = (s, sep) =>
  (s ?? "")
    .split(sep)
    .map((x) => x.trim())
    .filter(Boolean);

const keywords = (s) => list(s, ";").map((group) => list(group, "+"));

const HEADER_KEYS = new Set(["category", "prompt", "ar", "difficulty", "source", "note", "stopwords", "strict", "include", "nearfrom"]);

/** Parses one category file into question objects; `unjudged` lists questions without level lines. */
export function parseCategoryFile(text, category, file = `${category}.txt`) {
  const questions = [];
  const errors = [];
  const unjudged = [];
  let q = null;
  let section = null;
  const fail = (n, msg) => errors.push(`${file}:${n}: ${msg}`);

  text.split(/\r?\n/).forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    if (line.startsWith("===")) {
      const id = line.slice(3).trim();
      if (!/^[a-z0-9-]+$/.test(id)) fail(n, `bad question id "${id}"`);
      q = { id, category, header: {}, answers: [], near: [], line: n, level: null, judged: false };
      questions.push(q);
      section = "header";
      return;
    }
    if (!q) return fail(n, "text before the first === question");
    if (line === "answers:") return void (section = "answers");
    if (line === "near:") return void (section = "near");

    if (section === "header") {
      const m = line.match(/^([a-z]+):\s*(.*)$/);
      if (!m || !HEADER_KEYS.has(m[1])) return fail(n, `unknown header line "${line}"`);
      q.header[m[1]] = m[2];
      return;
    }

    if (section === "answers" && LEVEL_LINE.test(line)) {
      q.level = Number(LEVEL_LINE.exec(line)[1]);
      q.judged = true;
      return;
    }
    const fields = line.split("|").map((f) => f.trim());
    if (section === "answers") {
      let first = fields[0];
      const flagged = first.startsWith("?");
      if (flagged) first = first.slice(1).trim();
      let id = null;
      if (first.startsWith("@")) {
        const sp = first.indexOf(" ");
        id = first.slice(1, sp);
        first = first.slice(sp + 1).trim();
      }
      if (!first) return fail(n, "answer without text");
      q.answers.push({ id, text: first, ar: fields[1], aliases: fields[2], note: fields[3], source: fields[4], kw: fields[5], flagged, line: n, level: q.level });
    } else if (section === "near") {
      if (!fields[0] || !fields[1]) return fail(n, "a near miss needs text and a note");
      q.near.push({ text: fields[0], note: fields[1], aliases: fields[2], kw: fields[3] });
    }
  });

  const out = questions.map((q) => {
    const h = q.header;
    if (!h.prompt) fail(q.line, `${q.id}: missing prompt`);
    if (h.category) q.category = h.category;
    const count = q.answers.length;
    if (!q.judged) unjudged.push(q.id);
    else if (q.answers.some((a) => a.level === null)) fail(q.line, `${q.id}: some answers come before the first level line`);
    const ids = new Set();
    const answers = q.answers.map((a, i) => {
      const id = a.id ?? slug(a.text);
      if (ids.has(id)) fail(a.line, `${q.id}: duplicate answer id "${id}"`);
      ids.add(id);
      const answer = {
        id,
        text: a.text,
        textAr: a.ar || null,
        level: a.level ?? levelForPosition(i, count),
        aliases: [...new Set(list(a.aliases, ";"))],
        source: a.source || h.source || null,
        note: a.note || null,
      };
      const kw = keywords(a.kw);
      if (kw.length) answer.keywords = kw;
      if (a.flagged) answer.review = "flagged";
      return answer;
    });
    const nearMisses = q.near.map((m) => {
      const near = { text: m.text, aliases: list(m.aliases, ";"), note: m.note };
      const kw = keywords(m.kw);
      if (kw.length) near.keywords = kw;
      return near;
    });
    const out = {
      id: q.id,
      category: q.category,
      prompt: h.prompt ?? "",
      promptAr: h.ar || null,
      difficulty: h.difficulty || "medium",
      status: "draft",
      source: h.source || null,
      note: h.note || null,
      stopwords: list(h.stopwords, ","),
      strictSpelling: h.strict === "yes",
      answers,
      nearMisses,
    };
    if (h.include) out.include = h.include;
    if (h.nearfrom) out.nearfrom = h.nearfrom;
    return out;
  });
  return { questions: out, errors, unjudged };
}

/** Letters and digits only, lowercase, without diacritics or a leading article: for spotting the same answer twice. */
function plainKey(text) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/['’‘`ʿʾ]/g, "")
    .replace(/\b(al|el|as|ash|at|ad|adh|ar|az|an)[- ]/g, "")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "");
}

function forms(answer) {
  return [answer.text, answer.textAr, ...answer.aliases].filter(Boolean).map(plainKey).filter(Boolean);
}

/**
 * Resolves `include:` lines: "include: quran-qurra -ibn-muhaysin, books-hanafi" adds every
 * answer of the named questions (except the listed answer ids) after the question's own,
 * at least INCLUDED_MIN_LEVEL rare. An answer that is already there under any spelling is
 * left out. Includes do not chain.
 */
export function resolveIncludes(questions, errors) {
  const byId = new Map(questions.map((q) => [q.id, q]));
  for (const q of questions) {
    if (!q.include) continue;
    const taken = new Set(q.answers.flatMap(forms));
    const ids = new Set(q.answers.map((a) => a.id));
    for (const part of q.include.split(",").map((x) => x.trim()).filter(Boolean)) {
      const [named, ...rest] = part.split(/\s+/);
      // "quran-qurra=4": the included answers all sit at that level here, as the owners chose.
      const [sourceId, fixed] = named.split("=");
      const level = fixed === undefined ? null : Number(fixed);
      if (level !== null && !(Number.isInteger(level) && level >= 1 && level <= 6)) {
        errors.push(`${q.id}: include level "${fixed}" for ${sourceId} is not 1 to 6`);
        continue;
      }
      const skip = new Set(rest.filter((r) => r.startsWith("-")).map((r) => r.slice(1)));
      // "@nur-al-idah=1": that one included answer sits at that level here, as the owners chose.
      const only = new Map();
      for (const r of rest.filter((r) => r.startsWith("@"))) {
        const [oid, olevel] = r.slice(1).split("=");
        const n = Number(olevel);
        if (!(Number.isInteger(n) && n >= 1 && n <= 6)) errors.push(`${q.id}: include level "${olevel}" for ${oid} is not 1 to 6`);
        else only.set(oid, n);
      }
      const source = byId.get(sourceId);
      if (!source) {
        errors.push(`${q.id}: include names an unknown question "${sourceId}"`);
        continue;
      }
      for (const id of only.keys()) if (!source.answers.some((a) => a.id === id)) errors.push(`${q.id}: include sets the level of "${id}", which ${sourceId} does not have`);
      for (const id of skip) if (!source.answers.some((a) => a.id === id)) errors.push(`${q.id}: include skips "${id}", which ${sourceId} does not have`);
      for (const a of source.answers) {
        if (a.from || skip.has(a.id)) continue;
        // Its own name (text or Arabic) already listed here: the same book, so left out.
        const names = [a.text, a.textAr].filter(Boolean).map(plainKey).filter(Boolean);
        if (names.some((k) => taken.has(k))) continue;
        if (ids.has(a.id)) {
          errors.push(`${q.id}: included answer id "${a.id}" from ${sourceId} clashes with one of its own`);
          continue;
        }
        // An alias that another answer here already uses is dropped; the answer itself stays.
        // "+al-asl" in an include line keeps that answer's aliases even where another answer uses them,
        // so a name two books share asks the player for the author (see "ambiguous" in validation).
        const keepAliases = rest.some((r) => r === "+" + a.id);
        const aliases = keepAliases ? a.aliases : a.aliases.filter((al) => { const k = plainKey(al); return !k || !taken.has(k); });
        const copy = { ...a, aliases, level: only.get(a.id) ?? level ?? Math.max(a.level, INCLUDED_MIN_LEVEL), from: sourceId };
        q.answers.push(copy);
        forms(copy).forEach((k) => taken.add(k));
        ids.add(a.id);
      }
    }
    delete q.include;
  }
}

/** Resolves `nearfrom:` lines: adds the near misses of the named question after the question's own. */
export function resolveNearFrom(questions, errors) {
  const byId = new Map(questions.map((q) => [q.id, q]));
  for (const q of questions) {
    if (!q.nearfrom) continue;
    const source = byId.get(q.nearfrom);
    if (!source || source.nearfrom) errors.push(`${q.id}: nearfrom names an unknown question, or one that borrows itself: "${q.nearfrom}"`);
    else {
      const own = new Set(q.nearMisses.map((m) => plainKey(m.text)));
      q.nearMisses.push(...source.nearMisses.filter((m) => !own.has(plainKey(m.text))));
    }
  }
  for (const q of questions) delete q.nearfrom;
}

/** A retired question saved with the old tiers, read with levels. */
function upgradeRetired(q) {
  return {
    ...q,
    answers: q.answers.map(({ tier, ...a }) => ({ ...a, level: a.level ?? LEGACY_TIER_LEVEL[tier] ?? 3 })),
    retired: true,
  };
}

/** Reads every category file and the retired questions into one bank object. */
export function readBank(readText, readJson) {
  const meta = readJson("meta.json");
  const errors = [];
  const questions = [];
  const unjudged = [];
  for (const c of meta.categories) {
    const { questions: qs, errors: e, unjudged: u } = parseCategoryFile(readText(`${c.id}.txt`), c.id);
    questions.push(...qs);
    errors.push(...e);
    unjudged.push(...u);
  }
  resolveIncludes(questions, errors);
  resolveNearFrom(questions, errors);
  const retired = readJson("retired.json").map(upgradeRetired);
  const seen = new Set();
  for (const q of [...questions, ...retired]) {
    if (seen.has(q.id)) errors.push(`duplicate question id ${q.id}`);
    seen.add(q.id);
    if (!meta.categories.some((c) => c.id === q.category)) errors.push(`${q.id}: unknown category ${q.category}`);
  }
  return { bank: { ...meta, questions: [...questions, ...retired] }, errors, unjudged };
}

/** JSON with one question per line, so changes read as line diffs. */
export function serializeBank(bank) {
  const { questions, ...meta } = bank;
  return `${JSON.stringify(meta).slice(0, -1)},"questions":[\n${questions.map((q) => JSON.stringify(q)).join(",\n")}\n]}\n`;
}
