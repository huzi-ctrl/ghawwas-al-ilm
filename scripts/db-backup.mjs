// Saves the live database to backups/ghawwas-al-ilm-<date>.sql (works on Windows, macOS and Linux).
//   npm run db:backup
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const day = new Date().toISOString().slice(0, 10);
mkdirSync("backups", { recursive: true });
const file = join("backups", `ghawwas-al-ilm-${day}.sql`);
execFileSync("npx", ["wrangler", "d1", "export", "ghawwas-al-ilm", "--remote", `--output=${file}`], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
console.log(`Saved ${file}. Keep it private: it holds the answers players typed.`);
