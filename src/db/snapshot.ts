import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { zstdCompressSync, zstdDecompressSync, constants } from "node:zlib";
import { getTableName, sql } from "drizzle-orm";
import {
  anime, animeCharacter, animeGenre, animeStudio, character, critic, episode, genre, outsideLink, outsideScore, person, relation, service,
  sourceFact, studio, watchLink,
} from "./catalogue.ts";
import type { Database } from "./open.ts";

/**
 * A copy of the catalogue that comes with the code, so a new checkout, a test
 * and a build all have one without asking Kitsu for it. It holds no accounts
 * and nothing people wrote. The live database moves on without it.
 */
export const SNAPSHOT = join(process.cwd(), "data", "catalogue.json.zst");

/** In an order that satisfies every foreign key. */
const TABLES = [
  genre, studio, service, character, person, anime, animeGenre, animeStudio, watchLink, episode, animeCharacter, relation,
  outsideScore, outsideLink, critic, sourceFact,
];

const rowsOf = (result: unknown) => (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as Record<string, unknown>[];

export async function makeSnapshot(db: Database) {
  const parts = [];
  for (const table of TABLES) {
    const [row] = rowsOf(await db.execute(sql`select coalesce(json_agg(t order by t::text), '[]')::text as rows from ${table} t`));
    parts.push(`${JSON.stringify(getTableName(table))}:${row!.rows as string}`);
  }
  return zstdCompressSync(Buffer.from(`{${parts.join(",\n")}}`), { params: { [constants.ZSTD_c_compressionLevel]: 19 } });
}

/** Fills an empty catalogue. Leaves one that has anything in it alone. */
export async function loadSnapshot(db: Database) {
  const [found] = await db.select({ id: anime.id }).from(anime).limit(1);
  if (found || !existsSync(SNAPSHOT)) return false;
  const data = JSON.parse(zstdDecompressSync(readFileSync(SNAPSHOT)).toString()) as Record<string, Record<string, unknown>[]>;
  await db.transaction(async (tx) => {
    for (const table of TABLES) {
      const name = sql.identifier(getTableName(table));
      const rows = data[getTableName(table)] ?? [];
      for (let i = 0; i < rows.length; i += 5000)
        await tx.execute(sql`insert into ${name} select * from json_populate_recordset(null::${name}, ${JSON.stringify(rows.slice(i, i + 5000))}::json)`);
    }
  });
  // These could not be checked while the catalogue was empty. If an old rating
  // is about an anime we no longer list, new ones are still checked.
  for (const name of ["rating", "comment", "list_entry"])
    await db.execute(sql`alter table ${sql.identifier(name)} validate constraint ${sql.identifier(`${name}_anime_anime_slug_fk`)}`)
      .catch(() => console.warn(`Some rows in "${name}" are about anime that are not in the catalogue.`));
  await db.execute(sql`analyze`);
  return true;
}
