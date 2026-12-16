// First-time Cloudflare setup, in one command, after `npx wrangler login`:
//
//   npm run setup:cloudflare
//
// It is safe to run again: each step is skipped when it is already done.
//   1. Finds the D1 database `ghawwas-al-ilm`, or creates it, and writes its id into wrangler.jsonc.
//   2. Creates the database tables (Wrangler asks you to confirm).
//   3. Builds the site and deploys it. On the first deploy it also makes the reviewer token
//      (ADMIN_TOKEN) and the hashing salt (HASH_SALT) and uploads them as secrets; the token is
//      printed once, for your password manager. Existing secrets are never replaced.
//
// The Claude API key is not set here, because it costs money: see DEPLOYMENT.md §5.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = join(ROOT, "wrangler.jsonc");
const DB_NAME = "ghawwas-al-ilm";
const PLACEHOLDER = "REPLACE_WITH_YOUR_DATABASE_ID";
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** The id of the database called `name` in `wrangler d1 list --json` output, or null. */
export function findDatabaseId(listJson, name = DB_NAME) {
  let list;
  try {
    list = JSON.parse(listJson);
  } catch {
    return null;
  }
  const found = Array.isArray(list) ? list.find((db) => db?.name === name) : null;
  const id = found?.uuid ?? found?.id ?? null;
  return typeof id === "string" && UUID.test(id) ? id : null;
}

/** wrangler.jsonc text with the placeholder database id replaced (comments kept). */
export function withDatabaseId(configText, id) {
  if (!UUID.test(id)) throw new Error(`Not a database id: ${id}`);
  return configText.replace(`"database_id": "${PLACEHOLDER}"`, `"database_id": "${id}"`);
}

/** The database id already in wrangler.jsonc, or null while it is the placeholder. */
export function configuredDatabaseId(configText) {
  const m = configText.match(/"database_id":\s*"([^"]+)"/);
  return m && m[1] !== PLACEHOLDER ? m[1] : null;
}

/** Names of the secrets in `wrangler secret list` output, or null if it could not be read. */
export function secretNames(listJson) {
  try {
    const list = JSON.parse(listJson);
    return Array.isArray(list) ? list.map((s) => s?.name).filter(Boolean) : null;
  } catch {
    return null;
  }
}

export function newSecret() {
  return randomBytes(24).toString("base64url");
}

// ---------------------------------------------------------------------------------------------

/** On Windows the command runs through the shell, so quote any argument with a space. */
function quoted(args) {
  return process.platform === "win32" ? args.map((a) => (/\s/.test(a) ? `"${a}"` : a)) : args;
}

function wrangler(args, { capture = false } = {}) {
  const result = spawnSync("npx", quoted(["--no-install", "wrangler", ...args]), {
    cwd: ROOT,
    shell: process.platform === "win32",
    stdio: capture ? ["inherit", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true" },
  });
  return { ok: result.status === 0, out: result.stdout ?? "", err: result.stderr ?? "" };
}

function npm(args) {
  const result = spawnSync("npm", args, { cwd: ROOT, shell: process.platform === "win32", stdio: "inherit" });
  return result.status === 0;
}

function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function main() {
  console.log("Checking you are signed in to Cloudflare…");
  const who = wrangler(["whoami"], { capture: true });
  if (!who.ok || /not authenticated/i.test(who.out + who.err)) {
    stop("You are not signed in. Run `npx wrangler login`, then run this again.");
  }

  // 1. The database.
  let config = readFileSync(CONFIG, "utf8");
  let id = configuredDatabaseId(config);
  if (id) {
    console.log(`Database id already in wrangler.jsonc (${id}).`);
  } else {
    let list = wrangler(["d1", "list", "--json"], { capture: true });
    if (!list.ok) stop(`Could not list your D1 databases:\n${list.err}`);
    id = findDatabaseId(list.out);
    if (!id) {
      console.log(`Creating the database ${DB_NAME}…`);
      const created = wrangler(["d1", "create", DB_NAME], { capture: true });
      if (!created.ok) stop(`Could not create the database:\n${created.out}${created.err}`);
      list = wrangler(["d1", "list", "--json"], { capture: true });
      id = findDatabaseId(list.out) ?? (created.out.match(UUID) ?? [null])[0];
      if (!id) stop("The database was created but its id could not be read. Copy it into wrangler.jsonc by hand (DEPLOYMENT.md §4).");
    } else {
      console.log(`Found the database ${DB_NAME}.`);
    }
    config = withDatabaseId(config, id);
    writeFileSync(CONFIG, config);
    console.log(`Wrote the database id into wrangler.jsonc (${id}). Commit this change.`);
  }

  // 2. The tables.
  console.log("\nCreating or updating the database tables…");
  if (!wrangler(["d1", "migrations", "apply", DB_NAME, "--remote"]).ok) stop("The tables could not be created.");

  // 3. Build, secrets and deploy.
  console.log("\nBuilding the site…");
  if (!npm(["run", "build:site"])) stop("The build failed; nothing was deployed.");

  const listed = wrangler(["secret", "list", "--format", "json"], { capture: true });
  // A Worker that has never been deployed has no secrets. Any other failure stops here, so a
  // network blip can never replace a reviewer token that already works.
  const neverDeployed = !listed.ok && /10007|does not exist|not found/i.test(listed.out + listed.err);
  if (!listed.ok && !neverDeployed) stop(`Could not read the Worker's secrets:\n${listed.out}${listed.err}`);
  const existing = listed.ok ? secretNames(listed.out) : [];
  if (existing === null) stop("Could not read the Worker's secrets (unexpected output from Wrangler).");
  const secrets = {};
  if (!existing.includes("ADMIN_TOKEN")) secrets.ADMIN_TOKEN = newSecret();
  if (!existing.includes("HASH_SALT")) secrets.HASH_SALT = newSecret();

  const dir = mkdtempSync(join(tmpdir(), "ghawwas-"));
  const file = join(dir, "secrets.json");
  let deployed;
  try {
    const args = ["deploy"];
    if (Object.keys(secrets).length > 0) {
      writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 });
      args.push("--secrets-file", file);
    }
    console.log("\nDeploying…");
    deployed = wrangler(args).ok;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  if (!deployed) stop("The deploy failed. Nothing about your secrets changed; fix the error above and run this again.");

  console.log("\nDone. The address is printed above (https://ghawwas-al-ilm.<your-subdomain>.workers.dev).");
  if (secrets.ADMIN_TOKEN) {
    console.log("\nYour reviewer token, shown only this once. Save it in your password manager now;");
    console.log("you paste it on the review page (/review/):\n");
    console.log(`    ${secrets.ADMIN_TOKEN}\n`);
    console.log("Lost it? Make a new one with `npx wrangler secret put ADMIN_TOKEN`.");
  }
  console.log("\nNext: open <address>/api/health. The checker stays off until you add an API key (DEPLOYMENT.md §5).");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
