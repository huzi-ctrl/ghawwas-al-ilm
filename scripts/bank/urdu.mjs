// The Urdu for the question bank (content/urdu/*.txt), shared by the build script and the tests.
// See "Urdu" in content/README.md for the format.
//
// It is kept apart from the questions: the players who chose Urdu fetch it (questions.ur.json) and
// the game adds it to the bank by question and answer id (addUrdu in src/lib/urdu.ts). An answer
// that an `include:` line borrowed takes its Urdu from the question it came from.

const HEADERS = new Set(["prompt", "stopwords"]);

const list = (s, sep) =>
  (s ?? "")
    .split(sep)
    .map((x) => x.trim())
    .filter(Boolean);

/** Parses one file into { questionId: { prompt, stopwords, answers: { id: [Urdu, ...other forms] }, near: { text: { forms, note } } } }. */
export function parseUrduFile(text, file) {
  const questions = {};
  const errors = [];
  let q = null;
  let section = null;
  const fail = (n, msg) => errors.push(`${file}:${n}: ${msg}`);
  text.split(/\r?\n/).forEach((raw, i) => {
    const n = i + 1;
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    if (line.startsWith("===")) {
      const id = line.slice(3).trim();
      if (questions[id]) fail(n, `question "${id}" is here twice`);
      q = { prompt: "", stopwords: [], answers: {}, near: {} };
      questions[id] = q;
      section = "header";
      return;
    }
    if (!q) return fail(n, "text before the first === question");
    if (line === "answers:") return void (section = "answers");
    if (line === "near:") return void (section = "near");
    if (section === "header") {
      const m = line.match(/^([a-z]+):\s*(.*)$/);
      if (!m || !HEADERS.has(m[1])) return fail(n, `unknown header line "${line}"`);
      if (m[1] === "prompt") q.prompt = m[2];
      else q.stopwords = list(m[2], ",");
      return;
    }
    const fields = line.split("|").map((f) => f.trim());
    if (section === "answers") {
      const [id, urdu, others] = fields;
      if (!id || !urdu) return fail(n, "an answer needs its id and its Urdu");
      if (q.answers[id]) fail(n, `answer "${id}" is here twice`);
      q.answers[id] = [...new Set([urdu, ...list(others, ";")])];
    } else {
      const [name, forms, note] = fields;
      if (!name || !forms || !note) return fail(n, "a near miss needs its English text, its Urdu and a note");
      q.near[name] = { forms: [...new Set(list(forms, ";"))], note };
    }
  });
  return { questions, errors };
}

/** A content/urdu file's text with a line for each new answer of a question ({ id: Urdu name }); ids it has already are left as they are. */
export function addUrduAnswers(text, qid, names) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim() === `=== ${qid}`);
  if (start < 0) return text;
  const next = lines.findIndex((l, i) => i > start && l.trim().startsWith("==="));
  const part = lines.slice(start, next < 0 ? lines.length : next);
  const at = part.findIndex((l) => l.trim() === "answers:");
  if (at < 0) return text;
  // After the question's last answer: before "near:", or where its last line ends.
  let end = part.findIndex((l) => l.trim() === "near:");
  if (end < 0) end = part.length;
  while (end > at + 1 && !part[end - 1].trim()) end--;
  const has = new Set(part.slice(at + 1, end).map((l) => l.split("|")[0].trim()));
  const added = Object.entries(names).flatMap(([id, urdu]) => (urdu && !has.has(id) ? [`${id} | ${urdu}`] : []));
  lines.splice(start + end, 0, ...added);
  return lines.join("\n");
}

/**
 * Parses urdu/notes.txt, the Urdu of the notes on right answers: `English note | Urdu`, or `@question-id English note | Urdu`
 * for one question only. The English is the key, so a note that is reworded loses its Urdu until that is redone.
 */
export function parseUrduNotes(text, file = "urdu/notes.txt") {
  const notes = new Map();
  const errors = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const fields = line.split("|").map((f) => f.trim());
    if (fields.length !== 2 || !fields[0] || !fields[1]) errors.push(`${file}:${i + 1}: a note needs its English and its Urdu`);
    else if (notes.has(fields[0])) errors.push(`${file}:${i + 1}: "${fields[0]}" is here twice`);
    else notes.set(fields[0], fields[1]);
  });
  return { notes, errors };
}

/** Letters only, with the letters Urdu and Arabic write differently made one, and no article: for spotting the same Urdu twice. */
export function urduKey(text) {
  return text
    .replace(/\([^)]*\)/g, " ")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[ٱ]/g, "ا")
    .replace(/[ةۃہھ]/g, "ه")
    .replace(/[ىیے]/g, "ي")
    .replace(/ک/g, "ك")
    .replace(/ں/g, "ن")
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => (w.length >= 4 && w.startsWith("ال") ? w.slice(2) : w).replace(/(.)ء+$/u, "$1"))
    .join("");
}

/**
 * The Urdu bank for the questions in `bank`: { questions: { id: { prompt, stopwords?, answers, notes?, near? } } }.
 *
 * `errors` are lines the files should not have. Two lists are only for information, so that a change to
 * a question in English or Arabic is never held up by its Urdu: `missing` is what has no Urdu yet (the
 * game shows its English and Arabic instead), and `unused` is Urdu left out, because its question,
 * answer or near miss is gone or because another answer already has that name.
 */
export function buildUrdu(bank, readText) {
  const errors = [];
  const unused = [];
  const missing = { prompts: [], answers: [], notes: [], near: [] };
  const files = {};
  const { notes: noteLines, errors: noteErrors } = parseUrduNotes(readText("urdu/notes.txt"));
  errors.push(...noteErrors);
  const notesUsed = new Set();
  for (const c of bank.categories) {
    let text;
    try {
      text = readText(`urdu/${c.id}.txt`);
    } catch {
      continue;
    }
    const parsed = parseUrduFile(text, `urdu/${c.id}.txt`);
    errors.push(...parsed.errors);
    for (const [id, q] of Object.entries(parsed.questions)) {
      if (files[id]) errors.push(`urdu/${c.id}.txt: question "${id}" is already in another file`);
      files[id] = q;
    }
  }
  const questions = {};
  const known = new Set(bank.questions.map((q) => q.id));
  for (const id of Object.keys(files)) if (!known.has(id)) unused.push(`question ${id} (no such question)`);
  for (const q of bank.questions) {
    const u = files[q.id];
    if (!u) {
      if (q.retired) continue;
      missing.prompts.push(q.id);
      missing.answers.push(...q.answers.filter((a) => !a.from).map((a) => `${q.id}/${a.id}`));
      continue;
    }
    if (!u.prompt) missing.prompts.push(q.id);
    const own = q.answers.filter((a) => !a.from);
    const ids = new Set(own.map((a) => a.id));
    for (const id of Object.keys(u.answers)) if (!ids.has(id)) unused.push(`${q.id}/${id} (no such answer)`);
    // One Urdu name for one answer: an answer's other forms give way to a name that is taken.
    const taken = new Map();
    for (const a of own) {
      for (const form of [a.text, a.textAr, ...a.aliases, u.answers[a.id]?.[0]]) {
        const key = form && urduKey(form);
        if (key && !taken.has(key)) taken.set(key, a.id);
      }
    }
    const answers = {};
    for (const a of own) {
      const forms = u.answers[a.id];
      if (!forms) {
        missing.answers.push(`${q.id}/${a.id}`);
        continue;
      }
      const [first, ...others] = forms;
      answers[a.id] = [first];
      for (const other of others) {
        const key = urduKey(other);
        const owner = taken.get(key);
        if (owner !== undefined && owner !== a.id) {
          unused.push(`${q.id}/${a.id}: ${other} (already ${owner})`);
          continue;
        }
        taken.set(key, a.id);
        answers[a.id].push(other);
      }
    }
    const notes = {};
    for (const a of own) {
      if (!a.note) continue;
      const line = [`@${q.id} ${a.note}`, a.note].find((l) => noteLines.has(l));
      if (line === undefined) {
        if (!q.retired) missing.notes.push(`${q.id}/${a.id}`);
        continue;
      }
      notesUsed.add(line);
      // "=": the answer's Urdu name already says it, so its note is empty and none is shown.
      const urdu = noteLines.get(line);
      notes[a.id] = urdu === "=" ? "" : urdu;
    }
    const texts = new Set(q.nearMisses.map((m) => m.text));
    for (const t of Object.keys(u.near)) if (!texts.has(t)) unused.push(`${q.id}/${t} (no such near miss)`);
    const near = {};
    for (const m of q.nearMisses) {
      const n = u.near[m.text];
      if (n) near[m.text] = [n.note, ...n.forms];
      else missing.near.push(`${q.id}/${m.text}`);
    }
    questions[q.id] = {
      prompt: u.prompt,
      ...(u.stopwords.length ? { stopwords: u.stopwords } : {}),
      answers,
      ...(Object.keys(notes).length ? { notes } : {}),
      ...(Object.keys(near).length ? { near } : {}),
    };
  }
  for (const line of noteLines.keys()) if (!notesUsed.has(line)) unused.push(`note "${line}" (no such note)`);
  return { urdu: { questions }, errors, missing, unused };
}

/** The questions with their Urdu added, as addUrdu (src/lib/urdu.ts) adds it in the browser: for the server's copies. */
export function withUrdu(questions, urdu) {
  const forms = (target, [first, ...others] = []) => (first ? { ...target, textUr: first, ...(others.length ? { aliasesUr: others } : {}) } : target);
  return questions.map((q) => {
    const own = urdu.questions[q.id];
    if (!own) return q;
    return {
      ...q,
      promptUr: own.prompt || null,
      ...(own.stopwords ? { stopwordsUr: own.stopwords } : {}),
      ...(own.others ? { othersUr: own.others } : {}),
      answers: q.answers.map((a) => {
        const source = a.from ? urdu.questions[a.from] : own;
        const note = source?.notes?.[a.id];
        return { ...forms(a, source?.answers[a.id]), ...(note !== undefined ? { noteUr: note } : {}) };
      }),
      nearMisses: q.nearMisses.map((m) => {
        const [note, ...names] = own.near?.[m.text] ?? [];
        return note ? { ...forms(m, names), noteUr: note } : m;
      }),
    };
  });
}

/** JSON with one question per line, so changes read as line diffs. */
export function serializeUrdu(urdu) {
  const lines = Object.entries(urdu.questions).map(([id, q]) => `${JSON.stringify(id)}:${JSON.stringify(q)}`);
  return `{"questions":{\n${lines.join(",\n")}\n}}\n`;
}
