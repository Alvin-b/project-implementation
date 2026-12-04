// Translates the SQLite dialect the ported API was written in into Postgres,
// inlining bound parameters as quoted literals (Postgres infers their type).

export type SqlValue = string | number | boolean | null | undefined | bigint;

export function quoteLiteral(v: SqlValue): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "boolean") return v ? "'1'" : "'0'";
  const s = String(v).replace(/\u0000/g, "");
  return "'" + s.replace(/'/g, "''") + "'";
}

/** Replace each `?` outside string literals with the matching parameter. */
export function bindParams(sql: string, params: SqlValue[]): string {
  let out = "";
  let i = 0;
  let inStr = false;
  for (let k = 0; k < sql.length; k++) {
    const c = sql[k]!;
    if (inStr) {
      out += c;
      if (c === "'") {
        if (sql[k + 1] === "'") { out += "'"; k++; } else inStr = false;
      }
      continue;
    }
    if (c === "'") { inStr = true; out += c; continue; }
    if (c === "?") {
      if (i >= params.length) throw new Error("Missing SQL parameter " + (i + 1));
      out += quoteLiteral(params[i++]);
      continue;
    }
    out += c;
  }
  return out;
}

/** SQLite's scalar MAX(a, b) / MIN(a, b) are GREATEST / LEAST in Postgres. */
function scalarMinMax(sql: string): string {
  const re = /\b(MAX|MIN)\s*\(/gi;
  let result = "";
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) {
    const start = m.index + m[0].length;
    let depth = 1;
    let commas = 0;
    let k = start;
    for (; k < sql.length && depth > 0; k++) {
      const c = sql[k];
      if (c === "(") depth++;
      else if (c === ")") depth--;
      else if (c === "," && depth === 1) commas++;
    }
    if (commas > 0) {
      result += sql.slice(last, m.index) + (m[1]!.toUpperCase() === "MAX" ? "GREATEST(" : "LEAST(");
      last = start;
    }
  }
  return result + sql.slice(last);
}

const REPLACE_KEYS: Record<string, string> = { kicd_designs: "id" };

export function translateSql(input: string): string | null {
  let sql = input.trim().replace(/;\s*$/, "");
  if (/^(CREATE|ALTER|DROP\s+INDEX|PRAGMA)\b/i.test(sql)) return null;
  if (/sqlite_master/i.test(sql)) {
    const name = /name\s*=\s*'(\w+)'/i.exec(sql)?.[1] ?? "";
    return `SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '${name}'`;
  }
  const ignore = /^INSERT\s+OR\s+IGNORE\s+INTO/i.test(sql);
  const replace = /^INSERT\s+OR\s+REPLACE\s+INTO\s+(\w+)\s*\(([^)]*)\)/i.exec(sql);
  if (ignore) {
    sql = sql.replace(/^INSERT\s+OR\s+IGNORE\s+INTO/i, "INSERT INTO");
    if (!/ON\s+CONFLICT/i.test(sql)) sql += " ON CONFLICT DO NOTHING";
  } else if (replace) {
    const table = replace[1]!;
    const key = REPLACE_KEYS[table] ?? "id";
    const cols = replace[2]!.split(",").map((c) => c.trim()).filter((c) => c && c !== key);
    sql = sql.replace(/^INSERT\s+OR\s+REPLACE\s+INTO/i, "INSERT INTO");
    sql += ` ON CONFLICT (${key}) DO UPDATE SET ` + cols.map((c) => `${c} = excluded.${c}`).join(", ");
  }
  sql = scalarMinMax(sql);
  // SQLite LIKE is case-insensitive for ASCII.
  sql = sql.replace(/\bNOT\s+LIKE\b/gi, "NOT ILIKE").replace(/(?<!NOT\s)\bLIKE\b/gi, "ILIKE");
  return sql;
}
