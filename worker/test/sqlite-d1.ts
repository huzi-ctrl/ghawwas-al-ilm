// A stand-in for Cloudflare D1 on Node's built-in SQLite, so the API's real SQL runs in tests.

import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import type { SqlDatabase, SqlResult, SqlStatement } from "../db";

const require = createRequire(import.meta.url);

interface NodeStatement {
  all(...params: unknown[]): unknown[];
  get(...params: unknown[]): unknown;
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}
interface NodeDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeStatement;
}

/** D1 refuses a LIKE pattern over 50 bytes, which plain SQLite allows. Patterns here are written in the SQL. */
function checkPatterns(sql: string): void {
  for (const [, pattern] of sql.matchAll(/\bLIKE\s+'((?:[^']|'')*)'/gi)) {
    if (Buffer.byteLength(pattern) > 50) throw new Error("D1_ERROR: LIKE or GLOB pattern too complex: SQLITE_ERROR");
  }
  if (/\bLIKE\s+\?/i.test(sql)) throw new Error("A bound LIKE pattern can pass D1's 50 bytes: use instr().");
}

function statement(db: NodeDatabase, sql: string, values: unknown[] = []): SqlStatement {
  checkPatterns(sql);
  const params = values.map((v) => (v === undefined ? null : typeof v === "boolean" ? Number(v) : v));
  return {
    bind: (...next) => statement(db, sql, next),
    first: async <T>() => (db.prepare(sql).get(...params) as T | undefined) ?? null,
    all: async <T>() => ({ results: db.prepare(sql).all(...params) as T[] }),
    run: async (): Promise<SqlResult> => {
      const r = db.prepare(sql).run(...params);
      return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    },
  };
}

/** A fresh in-memory database with the worker's migrations applied. */
export function testDatabase(): SqlDatabase & { raw: NodeDatabase } {
  const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (path: string) => NodeDatabase };
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  // Every migration, in order, as `wrangler d1 migrations apply` runs them.
  const dir = fileURLToPath(new URL("../migrations/", import.meta.url));
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) db.exec(readFileSync(dir + file, "utf8"));
  return {
    raw: db,
    prepare: (sql) => statement(db, sql),
    batch: async (statements) => Promise.all(statements.map((s) => s.run())),
  };
}
