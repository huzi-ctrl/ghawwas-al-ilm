// The small part of Cloudflare D1's API the worker uses. In production it is the D1 binding;
// the tests run the same SQL on Node's built-in SQLite (worker/test/sqlite-d1.ts).

export interface SqlResult {
  meta: { changes: number; last_row_id: number };
}

export interface SqlStatement {
  bind(...values: unknown[]): SqlStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<SqlResult>;
}

export interface SqlDatabase {
  prepare(sql: string): SqlStatement;
  batch(statements: SqlStatement[]): Promise<unknown[]>;
}

/** UTC calendar day, "2026-12-14". */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseJsonArray<T>(text: unknown): T[] {
  if (typeof text !== "string") return [];
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}
