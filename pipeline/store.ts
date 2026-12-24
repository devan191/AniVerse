/** Reads and writes the catalogue for sync.ts. Only what changed is written. */
import { createHash } from "node:crypto";
import { and, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { bulk, replaceAll, type Transaction } from "../src/db/bulk.ts";
import type { Database } from "../src/db/open.ts";
import {
  anime, animeCharacter, animeGenre, animeStudio, character, critic, episode, genre, outsideLink, outsideScore, person, relation, service,
  sourceFact, studio, watchLink,
} from "../src/db/catalogue.ts";
import { SERVICES, type Facts, type Opinions, type Shaped, type Watch } from "./shape.ts";
import type { KitsuRole } from "./sources/kitsu.ts";

export type Update = {
  id: number;
  shaped?: Shaped;
  watch?: Watch[];
  opinions?: Opinions;
  cast?: KitsuRole[];
};

const print = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("base64url").slice(0, 16);

export async function loadFacts(db: Database, ids: number[]) {
  const facts = new Map<number, Facts>();
  if (ids.length)
    for (const { animeId, source, body } of await db.select().from(sourceFact).where(inArray(sourceFact.animeId, ids)))
      facts.set(animeId, { ...facts.get(animeId), [source]: body });
  return facts;
}

/** Remembers what a source said. Returns the anime for which it said something new. */
export async function saveFacts(tx: Transaction, source: keyof Facts, facts: Map<number, unknown>) {
  const rows = [...facts].map(([animeId, body]) => ({ animeId, source, body, checkedAt: new Date() }));
  if (!rows.length) return [];
  const old = new Map((await tx.select({ id: sourceFact.animeId, body: sourceFact.body }).from(sourceFact)
    .where(and(eq(sourceFact.source, source), inArray(sourceFact.animeId, [...facts.keys()])))).map((r) => [r.id, sorted(r.body)]));
  const news = rows.filter((r) => old.get(r.animeId) !== sorted(r.body));
  await bulk(tx, sourceFact, news, sql`on conflict (anime_id, source) do update set body = excluded.body`);
  await tx.update(sourceFact).set({ checkedAt: new Date() }).where(and(eq(sourceFact.source, source), inArray(sourceFact.animeId, [...facts.keys()])));
  return news.map((r) => r.animeId);
}

/** JSON with its keys in order, because the database does not keep ours. */
const sorted = (value: unknown): string =>
  JSON.stringify(value, (_, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

export async function save(tx: Transaction, updates: Update[]) {
  if (!updates.length) return { added: [], changed: [] };
  const before = new Map((await tx.select({ id: anime.id, prints: anime.prints, removedAt: anime.removedAt }).from(anime).where(inArray(anime.id, updates.map((u) => u.id)))).map((r) => [r.id, r]));
  const added = updates.filter((u) => u.shaped && !before.has(u.id)).map((u) => u.id);
  const changed = new Set<number>(added);
  const prints = new Map(updates.map((u) => [u.id, { ...before.get(u.id)?.prints }]));

  /** The updates whose part is new or different. */
  const fresh = <T>(part: string, pick: (update: Update) => T | undefined) =>
    updates.flatMap((u) => {
      const value = pick(u);
      if (value === undefined) return [];
      const mark = print(value);
      const known = prints.get(u.id)!;
      if (known[part] === mark && !before.get(u.id)?.removedAt) return [];
      known[part] = mark;
      changed.add(u.id);
      return [{ id: u.id, value }];
    });
  /** Swaps all rows an anime has in one table for new ones. */
  const swap = async <T extends PgTable>(table: T, parts: { id: number; value: object[] }[]) => {
    if (!parts.length) return;
    await tx.delete(table).where(inArray(getTableColumns(table).animeId!, parts.map((p) => p.id)));
    const rows = parts.flatMap(({ id, value }) => value.map((row, position) => ({ animeId: id, ...row, ...("position" in getTableColumns(table) ? { position } : {}) })));
    for (let i = 0; i < rows.length; i += 5000) await bulk(tx, table, rows.slice(i, i + 5000) as T["$inferInsert"][]);
  };

  const main = fresh("main", (u) => u.shaped?.main).map(({ value }) => ({ ...value, prints: {}, removedAt: null }));
  if (main.length)
    await bulk(tx, anime, main, sql`${replaceAll(anime, sql`id`, Object.keys(main[0]!), ["id", "slug", "prints"])},
      hue = case when anime.poster = excluded.poster then anime.hue end,
      chroma = case when anime.poster = excluded.poster then anime.chroma end,
      cover_width = case when anime.cover = excluded.cover then anime.cover_width end,
      cover_focus = case when anime.cover = excluded.cover then anime.cover_focus end`);

  const genres = fresh("genres", (u) => u.shaped?.genres);
  await bulk(tx, genre, [...new Set(genres.flatMap((g) => g.value))].map((name) => ({ name })), sql`on conflict do nothing`);
  await swap(animeGenre, genres.map(({ id, value }) => ({ id, value: value.map((g) => ({ genre: g })) })));

  const studios = fresh("studios", (u) => u.shaped?.studios);
  await bulk(tx, studio, [...new Set(studios.flatMap((s) => s.value.map((v) => v.studio)))].map((name) => ({ name })), sql`on conflict do nothing`);
  await swap(animeStudio, studios);

  const watch = fresh("watch", (u) => u.watch);
  if (watch.length) await bulk(tx, service, Object.entries(SERVICES).map(([name, { cost }]) => ({ name, cost })), sql`on conflict (name) do update set cost = excluded.cost`);
  await swap(watchLink, watch);

  await swap(episode, fresh("episodes", (u) => u.shaped?.episodes));
  await swap(relation, fresh("relations", (u) => u.shaped?.relations));

  const opinions = fresh("opinions", (u) => u.opinions);
  await swap(outsideScore, opinions.map(({ id, value }) => ({ id, value: value.scores })));
  await swap(outsideLink, opinions.map(({ id, value }) => ({ id, value: value.links })));
  await swap(critic, opinions.map(({ id, value }) => ({ id, value: value.critics })));
  const annUrls = opinions.map(({ id, value }) => ({ id, url: value.annUrl }));
  if (annUrls.length)
    await tx.execute(sql`update anime set ann_url = n.url from json_to_recordset(${JSON.stringify(annUrls)}::json) as n(id int, url text) where anime.id = n.id`);

  const casts = fresh("cast", (u) => u.cast);
  const roles = casts.flatMap((c) => c.value);
  const byId = <T extends { id: number }>(items: T[]) => [...new Map(items.map((item) => [item.id, item])).values()];
  await bulk(tx, character, byId(roles.map(({ id, name, image }) => ({ id, name, image }))), sql`on conflict (id) do update set name = excluded.name, image = excluded.image`);
  await bulk(tx, person, byId(roles.flatMap((r) => [r.japanese, r.english]).filter((p) => p !== null)), sql`on conflict (id) do update set name = excluded.name`);
  await swap(animeCharacter, casts.map(({ id, value }) => ({
    id, value: value.map((r) => ({ characterId: r.id, main: r.main, japaneseVoice: r.japanese?.id ?? null, englishVoice: r.english?.id ?? null })),
  })));
  const cast = updates.filter((u) => u.cast).map((u) => u.id);
  if (cast.length) await tx.update(anime).set({ castCheckedAt: new Date() }).where(inArray(anime.id, cast));

  const checked = updates.filter((u) => u.shaped).map((u) => u.id);
  if (checked.length) await tx.update(anime).set({ checkedAt: new Date() }).where(inArray(anime.id, checked));
  const marks = [...changed].map((id) => ({ id, prints: prints.get(id) }));
  if (marks.length)
    await tx.execute(sql`update anime set prints = n.prints, changed_at = now() from json_to_recordset(${JSON.stringify(marks)}::json) as n(id int, prints jsonb) where anime.id = n.id`);
  return { added, changed: [...changed] };
}
