// The reviewers' page. "Question by question" (questions.js) shows one question at a time with its
// answers, their levels and what the answer checker said; "Players' answers" (here) lists archive answers by status (filtered by question or searched),
// records decisions one at a time or in bulk through the reviewer API (/api/admin/*), and shows
// what the answer checker has cost. The reviewer token stays in this browser tab's session
// storage; the reviewer's name (recorded with each decision) stays in this browser.
(() => {
  const $ = (sel) => document.querySelector(sel);
  const list = $("#list");
  const status = $("#status");
  const tokenInput = $("#token");
  let token = sessionStorage.getItem("ghawwas-review-token") || "";
  let current = "pending";
  let view = "questions";
  let shown = 0;
  let total = 0;
  const selected = new Set();
  const questions = new Map();
  const PAGE = 50;
  const reviewerInput = $("#reviewer");
  const questionFilter = $("#question-filter");
  const searchInput = $("#search");
  reviewerInput.value = localStorage.getItem("ghawwas-reviewer") || "";
  reviewerInput.addEventListener("change", () => localStorage.setItem("ghawwas-reviewer", reviewerInput.value.trim()));
  const reviewer = () => reviewerInput.value.trim();
  const labels = new Map([...document.querySelectorAll("[data-status]")].map((b) => [b, b.textContent]));

  const LEVELS = ["Layman", "Student of Knowledge", "Scholar", "Mufti", "Grand Mufti", "Shaykh al-Islam"];

  let sayTimer = 0;
  /** In the question view the message floats at the bottom of the screen for a while (index.html). */
  function say(text) {
    clearTimeout(sayTimer);
    status.textContent = text;
    if (view === "questions") sayTimer = setTimeout(() => (status.textContent = ""), 8000);
  }

  async function api(path, options = {}) {
    const res = await fetch(`/api/admin/${path}`, {
      ...options,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(options.headers || {}) },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || `HTTP ${res.status}`);
    return body;
  }

  async function question(id) {
    if (!questions.has(id)) {
      questions.set(id, fetch(`/q/${encodeURIComponent(id)}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    }
    const found = await questions.get(id);
    if (!found) questions.delete(id); // did not load: try again next time
    return found;
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) node.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) if (c != null) node.append(c.nodeType ? c : document.createTextNode(String(c)));
    return node;
  }

  async function act(id, body) {
    try {
      await api(`answers/${id}`, { method: "POST", body: JSON.stringify({ ...body, reviewer: reviewer() }) });
      await (view === "questions" ? questionView.refreshChecked() : load());
      say("Saved.");
    } catch (e) {
      say(`Could not save: ${e.message}`);
    }
  }

  /** One archive answer with its form. In the question view (bulk = false) it has no tick box and no question line. */
  async function render(answer, bulk = true) {
    const q = await question(answer.question_id);
    const field = (label, name, value, extra = {}) => el("label", {}, label, el("input", { name, value: value ?? "", ...extra }));
    const levelSelect = el(
      "select",
      { name: "level" },
      [1, 2, 3, 4, 5, 6].map((n) =>
        el(
          "option",
          { value: String(n), selected: n === (answer.level || 5) },
          `${n}: ${LEVELS[n - 1]}${n === 1 ? ": almost anyone" : n === 6 ? ": specialists only" : ""}`
        )
      )
    );
    const aliasSelect = q
      ? el("select", { name: "aliasOf" }, el("option", { value: "" }, "Another spelling of…"), q.answers.map((a) => el("option", { value: a.id }, a.text)))
      : null;
    const form = el(
      "form",
      { onsubmit: (e) => e.preventDefault() },
      el("div", { class: "grid" }, field("Name to show", "canonical", answer.canonical || answer.input), field("Arabic", "canonicalAr", answer.canonical_ar, { dir: "rtl", lang: "ar" }), field("Urdu", "canonicalUr", answer.canonical_ur, { dir: "rtl", lang: "ur" }), el("label", {}, "Rarity level", levelSelect)),
      field("Other spellings (separated by ;)", "aliases", (answer.aliases || []).join("; ")),
      field("Reason shown to players (for a rejection)", "reason", answer.status === "pending" ? "" : answer.reason),
      field("Your note (sources checked, etc.)", "note", answer.reviewer_note),
      el(
        "div",
        { class: "row" },
        el("button", {
          type: "button",
          onclick: () =>
            act(answer.id, {
              action: "verify",
              canonical: form.canonical.value,
              canonicalAr: form.canonicalAr.value,
              canonicalUr: form.canonicalUr.value,
              level: Number(form.level.value),
              aliases: form.aliases.value.split(";").map((s) => s.trim()).filter(Boolean),
              note: form.note.value,
            }),
        }, "Verify: a correct answer"),
        el("button", { type: "button", class: "bad", onclick: () => act(answer.id, { action: "reject", reason: form.reason.value, note: form.note.value }) }, "Reject"),
        aliasSelect,
        aliasSelect && el("button", { type: "button", class: "ghost", onclick: () => aliasSelect.value && act(answer.id, { action: "alias", aliasOf: aliasSelect.value, note: form.note.value }) }, "Link"),
        answer.status === "pending" ? null : el("button", { type: "button", class: "ghost", onclick: () => act(answer.id, { action: "reopen", note: form.note.value }) }, "Back to awaiting review")
      )
    );
    const pick = bulk && el("input", {
      type: "checkbox",
      "aria-label": `Select ${answer.input}`,
      checked: selected.has(answer.id),
      onchange: (e) => {
        if (e.target.checked) selected.add(answer.id);
        else selected.delete(answer.id);
        updateBulk();
      },
    });
    const decided = answer.reviewed_by ? ` Decided by ${answer.reviewed_by} on ${answer.reviewed_at}.` : "";
    return el(
      "article",
      { class: "entry" },
      bulk ? el("p", { class: "q" }, q ? q.prompt : answer.question_id) : null,
      el("div", { class: "pick" }, pick || null, el("h2", {}, answer.input)),
      answer.flagged ? el("p", { class: "flag" }, `⚑ ${answer.flag_reason || "Flagged by the checker for a person to confirm."}`) : null,
      !answer.flagged && answer.flag_reason ? el("p", { class: "meta" }, `The checker's view: ${answer.flag_reason}.`) : null,
      el("p", { class: "meta" }, `Given ${answer.times_submitted} time(s). Checked by ${answer.checked_by || "nobody yet"}. Last change ${answer.updated_at}.${decided}`),
      answer.reason ? el("p", {}, answer.reason) : null,
      answer.sources && answer.sources.length
        ? el("ul", {}, answer.sources.map((s) => el("li", {}, el("a", { href: s.url, target: "_blank", rel: "noopener noreferrer nofollow" }, s.title))))
        : null,
      form
    );
  }

  // The tab labels carry how many answers each holds; the checker's tabs show only when it has any.
  async function counts() {
    const { archive, flagged = {}, checkerUsage, visitors } = await api("stats");
    if (visitors) renderPeople(visitors);
    renderCosts(checkerUsage || []);
    labels.forEach((label, b) => {
      const n = archive[b.dataset.status] || 0;
      const f = flagged[b.dataset.status] || 0;
      b.textContent = f ? `${label} (${n}, ${f} flagged)` : `${label} (${n})`;
      if (b.hasAttribute("data-checker")) b.hidden = n === 0;
    });
    return archive;
  }

  const share = (n, of) => `${n} (${of ? Math.round((100 * n) / of) : 0}%)`;
  const fill = (id, rows) =>
    document.querySelector(`#${id} tbody`).replaceChildren(...rows.map((cells) => el("tr", {}, cells.map((c) => el("td", {}, String(c))))));

  function renderRetention({ since, cohorts, overall, days }) {
    const parts = [["day1", "the next day"], ["day3", "on day 3"], ["day7", "on day 7"], ["within7", "on any of the first 7 days"]]
      .filter(([key]) => overall[key].of)
      .map(([key, when]) => `${overall[key].back} of ${overall[key].of} (${Math.round((100 * overall[key].back) / overall[key].of)}%) came back ${when}`);
    document.getElementById("retention-total").textContent = since
      ? `New players since ${since}: ${parts.length ? parts.join("; ") : "too early to say"}.`
      : "Nobody counted yet.";
    fill("cohorts", cohorts.map((c) => [c.day, c.players, ...[c.day1, c.day3, c.day7, c.within7].map((n) => (n === null ? "…" : share(n, c.players)))]));
    fill("breaks", days.map((d) => [d.day, d.afterBreak, d.notSince]));
  }

  function renderDives(dives) {
    fill("dives", dives.map((d) => [d.day, d.started, share(d.finished, d.started), d.easyStarted, share(d.easyFinished, d.easyStarted)]));
  }

  function renderPeople({ days, totals, dives, retention }) {
    if (retention) renderRetention(retention);
    if (dives) renderDives(dives);
    document.querySelector("#people tbody").replaceChildren(
      ...days.map((d) => el("tr", {}, el("td", {}, d.day), el("td", {}, String(d.visitors)), el("td", {}, String(d.players)), el("td", {}, String(d.returning))))
    );
    document.getElementById("people-total").textContent = totals.since
      ? `Since ${totals.since}: ${totals.visitors} visitors, ${totals.players} players. ${totals.days2} have played on 2 or more days, ${totals.days3} on 3 or more, ${totals.days7} on 7 or more.`
      : "Nothing counted yet.";
  }

  function query(offset) {
    const params = new URLSearchParams({ status: current, limit: String(PAGE), offset: String(offset) });
    if (questionFilter.value) params.set("question", questionFilter.value);
    if (searchInput.value.trim()) params.set("q", searchInput.value.trim());
    return `answers?${params}`;
  }

  /** Shows the first page of the current list, or (with more) adds the next page to it. */
  async function load(more = false) {
    document.querySelectorAll("[data-status]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.status === current)));
    if (!more) {
      selected.clear();
      shown = 0;
    }
    try {
      const [page, archive] = await Promise.all([api(query(shown)), more ? null : counts()]);
      const nodes = await Promise.all(page.answers.map((a) => render(a)));
      if (more) list.append(...nodes);
      else list.replaceChildren(...nodes);
      shown += page.answers.length;
      total = page.total ?? shown;
      $("#more").hidden = shown >= total;
      const all = archive ? Object.values(archive).reduce((a, b) => a + b, 0) : 1;
      say(
        total
          ? `${shown} of ${total} shown.`
          : all === 0
            ? "No answers yet. When a player types an answer the game doesn't know, it appears under Awaiting review."
            : "None in this list."
      );
      updateBulk();
    } catch (e) {
      if (!more) list.replaceChildren();
      say(`Could not load: ${e.message}`);
    }
  }

  // ── Bulk decisions ──
  function updateBulk() {
    const n = selected.size;
    $("#bulk").hidden = n === 0;
    $("#bulk-count").textContent = `${n} selected`;
  }

  async function bulk(action) {
    const ids = [...selected];
    if (!ids.length) return;
    const what = action === "verify" ? "Verify" : "Reject";
    if (!confirm(`${what} ${ids.length} answer(s)? Each keeps its own name, spellings and rarity.`)) return;
    try {
      const reason = $("#bulk-reason").value.trim();
      const result = await api("answers/bulk", { method: "POST", body: JSON.stringify({ ids, action, reason, reviewer: reviewer() }) });
      say(result.failed.length ? `Saved ${result.done.length}; ${result.failed.length} could not be saved.` : `Saved ${result.done.length}.`);
      $("#bulk-reason").value = "";
      await load();
    } catch (e) {
      say(`Could not save: ${e.message}`);
    }
  }

  // ── What the answer checker cost ──
  // Estimates from the providers' prices, for the checker in use now (a day on another checker or
  // model is priced as this one). Gemini 3.5 Flash-Lite, 23 December 2026: $0.30 per million input
  // tokens, $2.50 per million output tokens, search $14 per 1,000 after 5,000 free a month. Claude
  // Haiku 5.5, 15 December 2026: $0.10 and $0.50 per million; web search $10 per 1,000. The
  // provider's own usage page has the exact figures.
  const PRICES = {
    gemini: { name: "Gemini 3.5 Flash-Lite's paid prices; its free tier costs nothing", input: 0.3 / 1e6, output: 2.5 / 1e6, search: 14 / 1000 },
    claude: { name: "Claude Haiku 5.5's prices", input: 0.1 / 1e6, output: 0.5 / 1e6, search: 10 / 1000 },
  };
  async function renderCosts(rows) {
    const health = await fetch("/api/health").then((r) => r.json()).catch(() => ({}));
    const PRICE = /claude|anthropic/i.test(health.checkerService || "") ? PRICES.claude : PRICES.gemini;
    const body = $("#costs tbody");
    const money = (n) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
    let sum = 0;
    body.replaceChildren(
      ...rows.map((r) => {
        const cost = r.input_tokens * PRICE.input + r.output_tokens * PRICE.output + r.searches * PRICE.search;
        sum += cost;
        return el("tr", {}, el("td", {}, r.day), el("td", {}, String(r.calls)), el("td", {}, String(r.searches)), el("td", {}, String(r.input_tokens + r.output_tokens)), el("td", {}, money(cost)));
      })
    );
    $("#costs-total").textContent = rows.length ? `About ${money(sum)} over the last ${rows.length} day(s) with checks (an estimate, at ${PRICE.name}).` : "The answer checker has not run yet.";
  }

  // ── Questions, for the filter and the question view ──
  let index = null;
  /** Every question in play: id, category, prompt and each answer's level (scripts/build-web.mjs). */
  function questionIndex() {
    index ??= fetch("/review/questions.json").then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    });
    index.catch(() => (index = null));
    return index;
  }

  const questionView = window.createQuestionView({ api, el, say, render, question, questionIndex, reviewer, LEVELS });

  function showView(name) {
    view = name;
    document.body.classList.toggle("by-question", name === "questions");
    document.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === name)));
    $("#view-questions").hidden = name !== "questions";
    document.querySelectorAll(".view-answers").forEach((n) => (n.hidden = name !== "answers"));
    say("");
    if (name === "questions") {
      selected.clear();
      updateBulk();
      return questionView.open();
    }
    return load();
  }

  let questionsListed = false;
  async function listQuestions() {
    if (questionsListed) return;
    questionsListed = true;
    try {
      const bank = await questionIndex();
      const options = [...bank]
        .sort((a, b) => a.category.localeCompare(b.category) || a.prompt.localeCompare(b.prompt))
        .map((q) => el("option", { value: q.id }, `${q.category}: ${q.prompt}`));
      questionFilter.append(...options);
    } catch {
      questionsListed = false;
    }
  }

  function show(open) {
    $("#lock").hidden = open;
    $("#desk").hidden = !open;
  }

  async function unlock(candidate) {
    token = candidate;
    try {
      await counts();
    } catch {
      token = "";
      sessionStorage.removeItem("ghawwas-review-token");
      show(false);
      $("#lock-status").textContent = candidate ? "That password didn't work. It is the ADMIN_TOKEN secret set with wrangler; check it and try again." : "";
      return;
    }
    sessionStorage.setItem("ghawwas-review-token", token);
    tokenInput.value = "";
    $("#lock-status").textContent = "";
    show(true);
    listQuestions();
    showView("questions");
  }

  $("#lock-form").addEventListener("submit", (e) => {
    e.preventDefault();
    unlock(tokenInput.value.trim());
  });
  $("#lock-again").addEventListener("click", () => {
    token = "";
    sessionStorage.removeItem("ghawwas-review-token");
    list.replaceChildren();
    questionView.clear();
    show(false);
    tokenInput.focus();
  });
  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));
  document.querySelectorAll("[data-status]").forEach((b) =>
    b.addEventListener("click", () => {
      current = b.dataset.status;
      load();
    })
  );
  let searchTimer = 0;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => load(), 300);
  });
  questionFilter.addEventListener("change", () => load());
  $("#more").addEventListener("click", () => load(true));
  $("#bulk-verify").addEventListener("click", () => bulk("verify"));
  $("#bulk-reject").addEventListener("click", () => bulk("reject"));
  $("#bulk-clear").addEventListener("click", () => {
    selected.clear();
    list.querySelectorAll('input[type="checkbox"]').forEach((c) => (c.checked = false));
    updateBulk();
  });
  $("#export").addEventListener("click", async () => {
    try {
      const data = await api("export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = el("a", { href: url, download: `reviewed-answers-${new Date().toISOString().slice(0, 10)}.json` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      say(`Could not export: ${e.message}`);
    }
  });
  if (token) unlock(token);
  else show(false);
})();
