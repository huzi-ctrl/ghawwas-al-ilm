// The "Question by question" view of the reviewers' page: one question at a time, with what the
// answer checker said about players' answers to it and every answer on its list with its level.
//
// A level chosen for an answer on the list is kept on the server and changes nothing in the game
// until it is merged into the content files (npm run review:merge). A level chosen for an answer
// the checker or a reviewer accepted counts at once, as those answers live in the database.
// Used by review.js, which holds the password, the API and the form for a player's answer.
window.createQuestionView = ({ api, el, say, render, question, questionIndex, reviewer, LEVELS }) => {
  const $ = (sel) => document.querySelector(sel);
  const select = $("#q-select");
  const category = $("#q-category");
  const show = $("#q-show");
  const search = $("#q-search");
  const body = $("#q-body");
  const VERDICTS = [
    ["pending", "Awaiting review", true],
    ["ai_accepted", "Accepted by the checker", true],
    ["verified", "Verified by a reviewer", true],
    ["ai_rejected", "Rejected by the checker", false],
    ["reviewer_rejected", "Rejected by a reviewer", false],
    ["alias", "Other spellings of listed answers", false],
  ];
  let index = [];
  /** question id → { archive: {status: n}, levels: [{answerId, level, from}] } */
  let overview = {};
  let ids = [];
  let current = "";
  /** Counts the questions asked for, so a slow reply never replaces a later question. */
  let asked = 0;

  /** A chosen level still to be merged: the list has the level it had when the choice was made. */
  const waiting = (q) => (overview[q.id]?.levels ?? []).filter((c) => q.levels[c.answerId] === c.from && c.level !== c.from);
  const count = (q, ...statuses) => statuses.reduce((n, s) => n + (overview[q.id]?.archive[s] ?? 0), 0);
  const TESTS = {
    all: () => true,
    checked: (q) => count(q, "ai_accepted", "ai_rejected", "alias", "verified", "reviewer_rejected") > 0,
    pending: (q) => count(q, "pending") > 0,
    levels: (q) => waiting(q).length > 0,
  };

  /** Fills the list of questions from the filters, keeping the current one if it is still there. */
  function listQuestions() {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = index.filter((q) => (!category.value || q.category === category.value) && TESTS[show.value](q) && words.every((w) => q.prompt.toLowerCase().includes(w)));
    ids = shown.map((q) => q.id);
    select.replaceChildren(...shown.map((q) => el("option", { value: q.id }, category.value ? q.prompt : `${q.category}: ${q.prompt}`)));
    if (!ids.length) {
      asked++;
      current = "";
      body.replaceChildren(el("p", { class: "muted" }, "No question fits these filters."));
    } else if (!ids.includes(current)) return go(ids[0]);
    select.value = current;
    place();
  }

  function place() {
    const at = ids.indexOf(current);
    $("#q-place").textContent = ids.length ? `${at + 1} of ${ids.length}` : "0 questions";
    $("#q-prev").disabled = at <= 0;
    $("#q-next").disabled = at < 0 || at >= ids.length - 1;
    const total = index.reduce((n, q) => n + waiting(q).length, 0);
    $("#q-waiting").textContent = total
      ? `${total} level change${total === 1 ? "" : "s"} saved here, not in the game yet. Next step: download, then add to the question files.`
      : "";
  }

  const levelSelect = (level, label, onchange) =>
    el(
      "select",
      { "aria-label": label, onchange },
      LEVELS.map((name, i) => el("option", { value: String(i + 1), selected: i + 1 === level }, `${i + 1} ${name}`))
    );

  async function go(id) {
    const turn = ++asked;
    current = id;
    select.value = id;
    history.replaceState(null, "", `#${id}`);
    place();
    body.replaceChildren(el("p", { class: "muted" }, "Loading…"));
    try {
      const [q, detail] = await Promise.all([question(id), api(`questions/${id}`)]);
      if (turn !== asked) return;
      if (!q) throw new Error("the question's file did not load");
      const checked = el("section", { class: "checked", "aria-label": "Players' answers" });
      await fillChecked(checked, detail.answers);
      if (turn !== asked) return;
      body.replaceChildren(...page(q, detail.levels, checked));
    } catch (e) {
      if (turn === asked) body.replaceChildren(el("p", { class: "warn" }, `Could not load this question: ${e.message}`));
    }
  }

  // ── Answers players gave ──

  async function fillChecked(section, answers) {
    const groups = VERDICTS.map(([status, title, open]) => ({ status, title, open, rows: answers.filter((a) => a.status === status) })).filter((g) => g.rows.length);
    section.replaceChildren(
      el("h3", {}, "Players' answers, checked by the answer checker"),
      ...(groups.length ? [] : [el("p", { class: "muted" }, "None yet for this question.")]),
      ...groups.map((g) => el("details", { open: g.open, "data-verdict": g.status }, el("summary", {}, `${g.title} (${g.rows.length})`), g.rows.map(checkedRow)))
    );
  }

  function checkedRow(a) {
    const name = a.status === "alias" ? `${a.input} = ${a.canonical || a.alias_of}` : a.canonical && a.canonical !== a.input ? `${a.canonical} (typed: ${a.input})` : a.input;
    const counts = a.status === "ai_accepted" || a.status === "verified";
    let level = a.level || 5;
    const picker =
      counts &&
      levelSelect(level, `Level of ${a.canonical || a.input}`, async () => {
        const wanted = Number(picker.value);
        picker.disabled = true;
        try {
          await api(`answers/${a.id}`, { method: "POST", body: JSON.stringify({ action: "level", level: wanted, reviewer: reviewer() }) });
          level = a.level = wanted;
          say(`Saved: ${a.canonical || a.input} is level ${wanted} in the game now.`);
        } catch (e) {
          picker.value = String(level);
          say(`Could not save: ${e.message}`);
        }
        picker.disabled = false;
      });
    // The full form is made only when it is opened: a question can have hundreds of answers.
    const more = el("details", { class: "meta" }, el("summary", {}, "Sources and decision"));
    more.addEventListener("toggle", async () => {
      if (more.open && more.children.length === 1) more.append(await render(a, false));
    });
    return el(
      "div",
      {},
      el("div", { class: "ans" }, el("div", {}, el("strong", {}, name), a.canonical_ar ? el("span", { lang: "ar", dir: "rtl" }, a.canonical_ar) : null), picker || null, a.reason ? el("p", { class: "meta" }, a.reason) : null),
      more
    );
  }

  /** Reads this question's player answers again after a decision, leaving the rest of the page alone. */
  async function refreshChecked() {
    const id = current;
    const [detail, all] = await Promise.all([api(`questions/${id}`), api("questions")]);
    overview = all.questions;
    const section = body.querySelector(".checked");
    if (id === current && section) await fillChecked(section, detail.answers);
    place();
  }

  // ── The question's own list ──

  function page(q, changes, checked) {
    const chosen = new Map(changes.map((c) => [c.answerId, c]));
    /** The level each answer will have once the choices are merged. */
    const levels = new Map(q.answers.map((a) => [a.id, chosen.get(a.id)?.from === a.level ? chosen.get(a.id).level : a.level]));
    const rows = new Map();
    let only = 0;
    const find = el("input", { type: "search", placeholder: "Find an answer", "aria-label": "Find an answer", autocomplete: "off", oninput: () => filter() });
    const chips = el("div", { class: "row chips", role: "group", "aria-label": "Show one level" });
    const warnings = el("div", {});

    function totals() {
      const n = LEVELS.map((_, i) => [...levels.values()].filter((l) => l === i + 1).length);
      chips.replaceChildren(
        ...LEVELS.map((name, i) =>
          el("button", { type: "button", class: "ghost", "aria-pressed": String(only === i + 1), onclick: () => ((only = only === i + 1 ? 0 : i + 1), totals(), filter()) }, `${i + 1} ${name}: ${n[i]}`)
        )
      );
      const tooMany = n[5] >= Math.max(...n.slice(0, 5)) || n[5] / levels.size >= 0.3; // as npm run bank warns
      warnings.replaceChildren(
        ...[!n[0] && "No answer is at level 1. Every question needs at least one.", !n[5] && "No answer is at level 6. Every question needs at least one.", tooMany && "Level 6 has too many answers. It should be a small group."]
          .filter(Boolean)
          .map((text) => el("p", { class: "warn" }, text))
      );
    }

    function filter() {
      const words = find.value.trim().toLowerCase();
      rows.forEach(({ row, text }, id) => (row.hidden = (only !== 0 && levels.get(id) !== only) || !text.includes(words)));
      groups.forEach((g) => (g.hidden = [...g.querySelectorAll(".ans")].every((r) => r.hidden)));
    }

    function answerRow(a) {
      const was = el("p", { class: "was" });
      const picker = levelSelect(levels.get(a.id), `Level of ${a.text}`, () => choose(Number(picker.value)));
      const row = el(
        "div",
        { class: "ans" },
        el("div", {}, el("strong", {}, a.text), a.textAr ? el("span", { lang: "ar", dir: "rtl" }, a.textAr) : null, a.textUr ? el("span", { lang: "ur", dir: "rtl" }, a.textUr) : null),
        picker,
        was,
        el("p", { class: "meta" }, [a.review === "flagged" ? "? To be checked" : null, a.note, a.source, a.from ? "Shared from another question" : null].filter(Boolean).join(" · "))
      );
      function mark() {
        const c = chosen.get(a.id);
        const stale = c && c.from !== a.level && c.level !== a.level;
        const changed = levels.get(a.id) !== a.level;
        row.classList.toggle("changed", changed);
        was.hidden = !changed && !stale;
        was.replaceChildren(
          ...(changed
            ? [`Was ${a.level}. Waiting to be added to the game.`, el("button", { type: "button", class: "ghost", onclick: () => choose(a.level) }, "Undo")]
            : stale
              ? [`You chose ${c.level} when this was ${c.from}. The question files have since set it to ${a.level}.`]
              : [])
        );
      }
      async function choose(level) {
        picker.disabled = true;
        try {
          const { change } = await api(`questions/${q.id}/level`, { method: "POST", body: JSON.stringify({ answerId: a.id, level, reviewer: reviewer() }) });
          if (change) chosen.set(a.id, change);
          else chosen.delete(a.id);
          levels.set(a.id, level);
          overview[q.id] = { archive: overview[q.id]?.archive ?? {}, levels: [...chosen.values()] };
          say(change ? `Saved: ${a.text}, level ${level}.` : `${a.text} is back at level ${level}.`);
          totals();
          place();
        } catch (e) {
          say(`Could not save: ${e.message}`);
        }
        picker.value = String(levels.get(a.id));
        picker.disabled = false;
        mark();
      }
      mark();
      rows.set(a.id, { row, text: [a.text, a.textAr, a.textUr, ...a.aliases].filter(Boolean).join(" ").toLowerCase() });
      return row;
    }

    const groups = LEVELS.map((name, i) => {
      const answers = q.answers.filter((a) => levels.get(a.id) === i + 1);
      return answers.length ? el("section", {}, el("h3", {}, `Level ${i + 1}: ${name}`), answers.map(answerRow)) : null;
    }).filter(Boolean);
    totals();

    return [
      el(
        "article",
        { class: "qhead" },
        el("h2", {}, q.prompt),
        q.promptAr ? el("p", { lang: "ar", dir: "rtl" }, q.promptAr) : null,
        q.promptUr ? el("p", { lang: "ur", dir: "rtl" }, q.promptUr) : null,
        el("p", { class: "meta muted" }, `${q.category} · ${q.difficulty} · ${q.answers.length} answers`)
      ),
      checked,
      el("h3", {}, "Answers on the list"),
      chips,
      warnings,
      el("div", { class: "row qpick" }, find),
      ...groups,
      ...(q.nearMisses.length
        ? [el("details", {}, el("summary", {}, `Wrong answers we ruled out (${q.nearMisses.length})`), q.nearMisses.map((n) => el("div", { class: "ans" }, el("strong", {}, n.text), el("p", { class: "meta" }, n.note))))]
        : []),
    ];
  }

  // ── Moving between questions ──

  async function open() {
    try {
      const [list, all] = await Promise.all([questionIndex(), api("questions")]);
      overview = all.questions;
      if (!index.length) {
        index = [...list].sort((a, b) => a.category.localeCompare(b.category) || a.prompt.localeCompare(b.prompt));
        category.append(...[...new Set(index.map((q) => q.category))].map((c) => el("option", { value: c }, c[0].toUpperCase() + c.slice(1))));
      }
      // The address keeps the question, so a reload comes back to it.
      const wanted = current || location.hash.slice(1);
      current = index.some((q) => q.id === wanted) ? wanted : "";
      const before = current;
      listQuestions(); // loads the first question itself when the filters leave the current one out
      if (before && current === before) go(current);
    } catch (e) {
      say(`Could not load: ${e.message}`);
    }
  }

  const step = (by) => {
    const next = ids[ids.indexOf(current) + by];
    if (!next) return;
    go(next);
    $("#view-questions").scrollIntoView();
  };
  $("#q-prev").addEventListener("click", () => step(-1));
  $("#q-next").addEventListener("click", () => step(1));
  select.addEventListener("change", () => go(select.value));
  category.addEventListener("change", listQuestions);
  show.addEventListener("change", listQuestions);
  let timer = 0;
  search.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(listQuestions, 250);
  });

  return {
    open,
    refreshChecked,
    clear() {
      asked++;
      current = "";
      body.replaceChildren();
    },
  };
};
