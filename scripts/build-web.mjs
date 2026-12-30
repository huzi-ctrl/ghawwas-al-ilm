// Builds the game as static files, in one of two shapes:
//
//   node scripts/build-web.mjs site        → dist/site: the public website (Cloudflare serves it;
//                                            worker/ answers /api/*). JavaScript and CSS are
//                                            separate, cacheable files, so the page needs no
//                                            inline script (a strict Content-Security-Policy).
//   node scripts/build-web.mjs standalone  → dist/standalone: one index.html with everything
//                                            inlined, plus questions.json (for a single-page host).
//
// The Urdu for the questions (questions.ur.json) and the Urdu fonts are files of their own, which
// only the players who chose Urdu download.
//
// Both use the same React screens as the Next.js app (src/standalone/main.tsx swaps them in
// place instead of by URL). Nothing loads from other hosts.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serializeUrdu, withUrdu } from "./bank/urdu.mjs";

const mode = process.argv[2] === "site" ? "site" : "standalone";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist", mode);
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const NAME = "Ghawwas al-Ilm";
const TITLE = "Ghawwas al-Ilm · غوّاص العلم";
const DESCRIPTION =
  "Ghawwas al-Ilm (غوّاص العلم) is a pearl-diving game of Islamic knowledge: seven questions with many right answers. The rarer your answer, the deeper you dive and the finer the pearl you bring up.";
const BANK_GLOBAL = "__GHAWWAS_AL_ILM_BANK__";
const hash = (data) => createHash("sha256").update(data).digest("hex").slice(0, 10);

// The bank is read from a global that the page sets after fetching questions.json. Its Urdu is
// fetched by the game itself (src/lib/urdu.ts), never bundled.
const bankFromGlobal = {
  name: "bank-from-global",
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/]data[\\/]questions\.json$/ }, () => ({
      contents: `export default globalThis.${BANK_GLOBAL};`,
      loader: "js",
    }));
    b.onLoad({ filter: /[\\/]src[\\/]data[\\/]questions\.ur\.json$/ }, () => ({ contents: "export default null;", loader: "js" }));
  },
};
const bank = JSON.parse(readFileSync(join(root, "src/data/questions.json"), "utf8"));
const { questions, ...meta } = bank;
const urdu = JSON.parse(readFileSync(join(root, "src/data/questions.ur.json"), "utf8"));

// Names that look like a typing slip of an answer but are something else (src/lib/others.ts), worked
// out here so that neither players' phones nor the Worker have to. It takes 20 to 40 seconds.
const othersJs = await build({
  entryPoints: [join(root, "src/lib/others.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
  logLevel: "warning",
});
const { namesOfOthers } = await import(`data:text/javascript;base64,${Buffer.from(othersJs.outputFiles[0].contents).toString("base64")}`);
for (const [id, names] of namesOfOthers(questions)) questions.find((q) => q.id === id).others = names;
for (const [id, names] of namesOfOthers(withUrdu(questions, urdu), true)) urdu.questions[id].others = names;
const urduText = serializeUrdu(urdu);

const js = await build({
  entryPoints: [join(root, "src/standalone/main.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  write: false,
  logLevel: "warning",
  plugins: [bankFromGlobal],
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.STANDALONE": '"1"',
    "process.env.GHAWWAS_BUILD": JSON.stringify(mode),
    // The address changes with the content, so a new version is fetched at once. The file is still only
    // kept for ten minutes (_headers): a phone that opens the site in the middle of a deploy can be given
    // the old file under the new address, and must not hold on to it.
    "process.env.GHAWWAS_URDU": JSON.stringify(`questions.ur.json?v=${hash(urduText)}`),
  },
});

const cssFile = join(outDir, "tmp-styles.css");
execFileSync(
  process.execPath,
  [join(root, "node_modules/@tailwindcss/cli/dist/index.mjs"), "-i", join(root, "src/app/globals.css"), "-o", cssFile, "--minify"],
  { cwd: root, stdio: ["ignore", "ignore", "inherit"] }
);
const css = readFileSync(cssFile, "utf8");
rmSync(cssFile);

// questions.json: the bank with one question per line, so changes read as line diffs.
const bankText = `${JSON.stringify(meta).slice(0, -1)},"questions":[\n${questions.map((q) => JSON.stringify(q)).join(",\n")}\n]}\n`;
JSON.parse(bankText);
writeFileSync(join(outDir, "questions.json"), bankText);
writeFileSync(join(outDir, "questions.ur.json"), urduText);

/** A Fontsource stylesheet with its woff2 files inlined (Latin, Latin Extended and Arabic subsets only). */
function inlineFonts(cssPath) {
  const dir = dirname(cssPath);
  return readFileSync(cssPath, "utf8")
    .replace(/\/\*[^*]*\*\//g, "")
    .replace(/@font-face\s*{[^}]*}/g, (block) => {
      const file = block.match(/url\(\.\/files\/([^)]+\.woff2)\)/)?.[1];
      if (!file || /cyrillic|vietnamese|greek/.test(file)) return "";
      const data = readFileSync(join(dir, "files", file)).toString("base64");
      return block.replace(/src:[^;]+;/, `src: url(data:font/woff2;base64,${data}) format("woff2");`).replace(/\s+/g, " ");
    })
    .trim();
}
const fonts = [
  "@fontsource/silkscreen/400.css",
  "@fontsource/silkscreen/700.css",
  "@fontsource-variable/pixelify-sans/index.css",
  "@fontsource-variable/readex-pro/index.css",
  "@fontsource-variable/reem-kufi/index.css",
]
  .map((f) => inlineFonts(join(root, "node_modules", f)))
  .join("\n");
const icon = readFileSync(join(root, "src/app/icon.svg"), "utf8").trim();

/**
 * The Urdu fonts, as files beside the page rather than inlined like the others: browsers fetch one
 * only when text is set in it. Their Arabic-script subsets only; Latin letters use the other fonts.
 */
const urduFonts = ["baloo-bhaijaan-2", "noto-nastaliq-urdu"].map((font) => {
  const dir = join(root, "node_modules/@fontsource-variable", font);
  const file = `${font}-arabic-wght-normal.woff2`;
  const data = readFileSync(join(dir, "files", file));
  const name = `${font}.${hash(data)}.woff2`;
  const face = readFileSync(join(dir, "index.css"), "utf8")
    .match(/@font-face\s*{[^}]*}/g)
    .find((block) => block.includes(`/${file}`))
    .replace(/src:[^;]+;/, `src: url(${name}) format("woff2");`)
    .replace(/\s+/g, " ");
  return { name, data, face };
});
const urduFaces = urduFonts.map((f) => f.face).join("\n");

/** Fetches questions.json (showing progress), sets the bank, then starts the game. */
const boot = (bundle) => `
{
  const status = document.getElementById("boot");
  const start = () => {
${bundle.replace(/<\/script/gi, "<\\/script")}
  };
  (async () => {
    try {
      const res = await fetch("questions.json");
      if (!res.ok || !res.body) throw new Error("HTTP " + res.status);
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (status) status.textContent = "Loading the questions… " + Math.round(received / 1024) + " KB";
      }
      const bytes = new Uint8Array(received);
      let at = 0;
      for (const c of chunks) { bytes.set(c, at); at += c.length; }
      globalThis.${BANK_GLOBAL} = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      if (status) status.textContent = "The questions could not be loaded. Check your connection and reload the page.";
      return;
    }
    start();
  })();
}
`;

const head = (extra) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta name="theme-color" content="#120c35">
${extra}`;
const bootMessage = `<div id="root"><p id="boot" style="margin:0;padding:40vh 20px 0;text-align:center;font:16px system-ui,sans-serif;color:#f6f1e7">Loading the questions…</p></div>`;
const kb = (text) => `${(Buffer.byteLength(text) / 1024).toFixed(0)} KB`;

if (mode === "standalone") {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
${head(`<meta name="claude:search" content="${NAME} (غوّاص العلم), an Islamic knowledge pearl-diving game in a retro 8-bit pixel style: seven timed questions on the Qur'an, hadith, the Sahabah, prophets, scholars, books, history, fiqh, Arabic and geography. Rarer correct answers earn higher grades (طالب العلم, Scholar, Mufti, Grand Mufti, Shaykh al-Islam) and sink the diver deeper from a dhow through six stages of the sea, ending with a real Gulf pearl grade or the legendary Durrat al-Ilm. Daily dive, practice dives, career ranks, diving report.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">`)}
<style>${fonts}
${urduFaces}</style>
<style>${css}</style>
</head>
<body>
${bootMessage}
<script>${boot(js.outputFiles[0].text)}</script>
</body>
</html>
`;
  writeFileSync(join(outDir, "index.html"), html);
  for (const f of urduFonts) writeFileSync(join(outDir, f.name), f.data);
  console.log(`dist/standalone/index.html         ${kb(html)}`);
  console.log(`dist/standalone/questions.json     ${kb(bankText)} (${questions.length} questions)`);
  console.log(`dist/standalone/questions.ur.json  ${kb(urduText)}`);
} else {
  const appJs = boot(js.outputFiles[0].text);
  const appCss = `${fonts}\n${urduFaces}\n${css}`;
  const jsName = `assets/app.${hash(appJs)}.js`;
  const cssName = `assets/app.${hash(appCss)}.css`;
  mkdirSync(join(outDir, "assets"), { recursive: true });
  writeFileSync(join(outDir, jsName), appJs);
  writeFileSync(join(outDir, cssName), appCss);
  for (const f of urduFonts) writeFileSync(join(outDir, "assets", f.name), f.data);

  // One small file per question, with its Urdu, which the API and the live rooms read to check answers.
  mkdirSync(join(outDir, "q"), { recursive: true });
  for (const q of withUrdu(questions, urdu)) writeFileSync(join(outDir, "q", `${q.id}.json`), JSON.stringify(q));

  writeFileSync(join(outDir, "icon.svg"), `${icon}\n`);
  if (existsSync(join(root, "public"))) cpSync(join(root, "public"), outDir, { recursive: true });

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
${head(`<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="Dive for rare answers about the Qur'an, hadith, scholars, history and Arabic, and bring up a pearl.">
<meta property="og:type" content="website">
<meta property="og:image" content="/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/${cssName}">
<script src="/${jsName}" defer></script>`)}
</head>
<body>
${bootMessage}
<noscript><p style="padding:20px;color:#f6f1e7;font:16px system-ui,sans-serif">${NAME} needs JavaScript to run.</p></noscript>
</body>
</html>
`;
  // The boot script reads questions.json relative to the page; the page lives at the root.
  writeFileSync(join(outDir, "index.html"), html);

  writeFileSync(
    join(outDir, "404.html"),
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found · ${NAME}</title><link rel="stylesheet" href="/${cssName}"></head><body><main class="dive"><section class="panel card notice"><h1 class="notice-title">This page is not in the sea.</h1><div class="notice-actions"><a class="px-btn" href="/">Back to the boat</a></div></section></main></body></html>\n`
  );
  writeFileSync(
    join(outDir, "manifest.webmanifest"),
    JSON.stringify(
      {
        name: TITLE,
        short_name: NAME,
        description: DESCRIPTION,
        start_url: "/",
        display: "standalone",
        background_color: "#120c35",
        theme_color: "#120c35",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
        ],
      },
      null,
      2
    )
  );
  writeFileSync(join(outDir, "robots.txt"), "User-agent: *\nAllow: /\nDisallow: /review/\nDisallow: /api/\n");
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
  ].join("; ");
  writeFileSync(
    join(outDir, "_headers"),
    `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/questions.json
  Cache-Control: public, max-age=600
/questions.ur.json
  Cache-Control: public, max-age=600
/q/*
  Cache-Control: public, max-age=600
/review/*
  X-Robots-Tag: noindex
`
  );
  // The reviewers' page (answers awaiting review), served at /review/.
  mkdirSync(join(outDir, "review"), { recursive: true });
  cpSync(join(root, "review-app"), join(outDir, "review"), { recursive: true });
  // Its list of questions, with each answer's level: far smaller than questions.json on a phone.
  const index = questions
    .filter((q) => !q.retired)
    .map((q) => ({ id: q.id, category: q.category, prompt: q.prompt, levels: Object.fromEntries(q.answers.map((a) => [a.id, a.level])) }));
  writeFileSync(join(outDir, "review", "questions.json"), JSON.stringify(index));

  console.log(`dist/site/index.html         ${kb(html)}`);
  console.log(`dist/site/${jsName}  ${kb(appJs)}`);
  console.log(`dist/site/${cssName} ${kb(appCss)}`);
  console.log(`dist/site/questions.json     ${kb(bankText)} (${questions.length} questions, one file each in q/)`);
  console.log(`dist/site/questions.ur.json  ${kb(urduText)} (fetched only in Urdu, with ${kb(Buffer.concat(urduFonts.map((f) => f.data)))} of fonts)`);
}
