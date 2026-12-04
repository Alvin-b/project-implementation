// A D1-compatible database object backed by Lovable Cloud (Postgres).
// Every statement runs server-side through the service-role-only elimu_exec function.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { bindParams, translateSql, type SqlValue } from "./sql-translate";

type Row = Record<string, unknown>;
interface ExecResult { rows: Row[]; changes: number }

async function execAll(statements: (string | null)[]): Promise<ExecResult[]> {
  const real = statements.filter((s): s is string => s !== null);
  let results: ExecResult[] = [];
  if (real.length) {
    const { data, error } = await supabaseAdmin.rpc("elimu_exec", { stmts: real });
    if (error) throw new Error(error.message);
    results = (data as unknown as ExecResult[]) ?? [];
  }
  let k = 0;
  return statements.map((s) => (s === null ? { rows: [], changes: 0 } : results[k++] ?? { rows: [], changes: 0 }));
}

const wrap = (r: ExecResult) => ({
  results: r.rows,
  success: true,
  meta: { changes: r.changes, last_row_id: (r.rows[0]?.["id"] as number | undefined) ?? 0, rows_read: r.rows.length },
});

export class Statement {
  constructor(readonly sql: string, readonly params: SqlValue[] = []) {}
  bind(...params: SqlValue[]) { return new Statement(this.sql, params); }
  compiled(): string | null {
    const t = translateSql(this.sql);
    return t === null ? null : bindParams(t, this.params);
  }
  async all() { const [r] = await execAll([this.compiled()]); return wrap(r!); }
  async run() { return this.all(); }
  async first(column?: string) {
    const [r] = await execAll([this.compiled()]);
    const row = r!.rows[0];
    if (!row) return null;
    return column ? (row[column] ?? null) : row;
  }
  async raw() { const [r] = await execAll([this.compiled()]); return r!.rows.map((row) => Object.values(row)); }
}

export const db = {
  prepare: (sql: string) => new Statement(sql),
  async batch(stmts: Statement[]) {
    const res = await execAll(stmts.map((s) => s.compiled()));
    return res.map(wrap);
  },
  async exec(sql: string) { await execAll([translateSql(sql)]); return { count: 1 }; },
};
