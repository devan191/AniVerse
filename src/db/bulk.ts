import { getTableColumns, getTableName, sql, type InferInsertModel, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Database } from "./open.ts";

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * Writes many rows with one statement. They travel as a single JSON value, so
 * ten thousand episodes cost one round trip. Rows must all have the same keys.
 */
export async function bulk<T extends PgTable>(db: Database | Transaction, table: T, rows: InferInsertModel<T>[], onConflict: SQL = sql``) {
  if (!rows.length) return;
  const columns = getTableColumns(table);
  const used = Object.keys(rows[0]!).map((key) => [key, columns[key]!.name] as const);
  const names = sql.join(used.map(([, name]) => sql.identifier(name)), sql`, `);
  const json = JSON.stringify(rows.map((row) => Object.fromEntries(used.map(([key, name]) => [name, (row as Record<string, unknown>)[key]]))));
  await db.execute(sql`insert into ${table} (${names}) select ${names} from json_populate_recordset(null::${sql.identifier(getTableName(table))}, ${json}::json) ${onConflict}`);
}

/** Takes every column except the key from the new row. */
export const replaceAll = <T extends PgTable>(table: T, key: SQL, keys: string[], except: string[] = []) =>
  sql`on conflict (${key}) do update set ${sql.join(
    keys.filter((k) => !except.includes(k)).map((k) => { const name = sql.identifier(getTableColumns(table)[k]!.name); return sql`${name} = excluded.${name}`; }), sql`, `)}`;
