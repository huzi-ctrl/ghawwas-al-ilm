// The reviewers' page: lists archive answers by status and records decisions through the
// reviewer API (/api/admin/*). The reviewer token stays in this browser tab's session storage.
(() => {
  const $ = (sel) => document.querySelector(sel);
  const list = $("#list");
  const status = $("#status");
  const tokenInput = $("#token");
  let token = sessionStorage.getItem("ghawwas-review-token") || "";
  let current = "pending";
  const questions = new Map();
  const labels = new Map([...document.querySelectorAll("[data-status]")].map((b) => [b, b.textContent]));

  const say = (text) => (status.textContent = text);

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
    return questions.get(id);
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
      await api(`answers/${id}`, { method: "POST", body: JSON.stringify(body) });
      say("Saved.");
      await load();
    } catch (e) {
      say(`Could not save: ${e.message}`);
    }
  }

  async function render(answer) {
    const q = await question(answer.question_id);
    const field = (label, name, value, extra = {}) => el("label", {}, label, el("input", { name, value: value ?? "", ...extra }));
    const levelSelect = el(
      "select",
      { name: "level" },
      [1, 2, 3, 4, 5, 6].map((n) =>
        el(
          "option",
          { value: String(n), selected: n === (answer.level || 5) },
          `${n}: ${["Layman: almost anyone", "Student of Knowledge", "Scholar", "Mufti", "Grand Mufti", "Shaykh al-Islam: specialists only"][n - 1]}`
        )
      )
    );
    const aliasSelect = q
      ? el("select", { name: "aliasOf" }, el("option", { value: "" }, "Another spelling of…"), q.answers.map((a) => el("option", { value: a.id }, a.text)))
      : null;
    const form = el(
      "form",
      { onsubmit: (e) => e.preventDefault() },
      el("div", { class: "grid" }, field("Name to show", "canonical", answer.canonical || answer.input), field("Arabic", "canonicalAr", answer.canonical_ar, { dir: "rtl", lang: "ar" }), el("label", {}, "Rarity (fixed once set)", levelSelect)),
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
    return el(
      "article",
      { class: "entry" },
      el("p", { class: "q" }, q ? q.prompt : answer.question_id),
      el("h2", {}, answer.input),
      el("p", { class: "meta" }, `Given ${answer.times_submitted} time(s). Checked by ${answer.checked_by || "nobody yet"}. Last change ${answer.updated_at}.`),
      answer.reason ? el("p", {}, answer.reason) : null,
      answer.sources && answer.sources.length
        ? el("ul", {}, answer.sources.map((s) => el("li", {}, el("a", { href: s.url, target: "_blank", rel: "noopener noreferrer nofollow" }, s.title))))
        : null,
      form
    );
  }

  // The tab labels carry how many answers each holds; the checker's tabs show only when it has any.
  async function counts() {
    const { archive } = await api("stats");
    labels.forEach((label, b) => {
      const n = archive[b.dataset.status] || 0;
      b.textContent = `${label} (${n})`;
      if (b.hasAttribute("data-checker")) b.hidden = n === 0;
    });
    return archive;
  }

  async function load() {
    document.querySelectorAll("[data-status]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.status === current)));
    try {
      const [{ answers }, archive] = await Promise.all([api(`answers?status=${current}&limit=100`), counts()]);
      list.replaceChildren(...(await Promise.all(answers.map(render))));
      const total = Object.values(archive).reduce((a, b) => a + b, 0);
      say(
        answers.length
          ? `${answers.length} shown.`
          : total === 0
            ? "No answers yet. When a player types an answer the game doesn't know, it appears under Awaiting review."
            : "None in this list."
      );
    } catch (e) {
      list.replaceChildren();
      say(`Could not load: ${e.message}`);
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
      $("#lock-status").textContent = candidate ? "That password didn't work. Check it in REVIEW PASSWORD.txt and try again." : "";
      return;
    }
    sessionStorage.setItem("ghawwas-review-token", token);
    tokenInput.value = "";
    $("#lock-status").textContent = "";
    show(true);
    load();
  }

  $("#lock-form").addEventListener("submit", (e) => {
    e.preventDefault();
    unlock(tokenInput.value.trim());
  });
  $("#lock-again").addEventListener("click", () => {
    token = "";
    sessionStorage.removeItem("ghawwas-review-token");
    list.replaceChildren();
    show(false);
    tokenInput.focus();
  });
  document.querySelectorAll("[data-status]").forEach((b) =>
    b.addEventListener("click", () => {
      current = b.dataset.status;
      load();
    })
  );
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
