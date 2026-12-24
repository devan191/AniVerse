/**
 * Keeps the catalogue up to date.
 *
 *   airing  every three hours: what is on air, new episodes and the calendar
 *   daily   once a day: newly announced anime, premieres and endings, ratings
 *           from every site, and a seventh of everything else, so nothing is
 *           ever more than about a week old
 *   full    everything at once, for an empty database
 *
 * Kitsu is asked first and must answer. The others may fail: what they said
 * last time is kept. Nothing is written until everything has been fetched and
 * looks sane, and then all of it in one transaction.
 *
 * Usage: npm run sync -- daily
 */
import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { Database } from "../src/db/open.ts";
import { anime, sourceFact, syncRun, watchLink } from "../src/db/catalogue.ts";
import { dominant, focus, look } from "./pictures.ts";
import { belongs, Names, ownLinks, relatedIds, shapeAnime, shapeCast, shapeOpinions, withBorrowed, type Facts, type Sibling } from "./shape.ts";
import { animeNewsNetwork, type AnnFact } from "./sources/ann.ts";
import { dataset, type DatasetFact } from "./sources/dataset.ts";
import { byIds, casts, extras, fromLists, LISTS, type KitsuAnime, type KitsuExtra, type KitsuRole, type List } from "./sources/kitsu.ts";
import { wikidata, type WikidataFact } from "./sources/wikidata.ts";
import { loadFacts, save, saveFacts, type Update } from "./store.ts";

export const JOBS = ["airing", "daily", "full"] as const;
export type Job = (typeof JOBS)[number];

/** Everything that talks to the internet, so tests can answer instead. */
export type Sources = {
  fromLists: typeof fromLists;
  byIds: typeof byIds;
  extras: typeof extras;
  casts: typeof casts;
  dataset: typeof dataset;
  wikidata: typeof wikidata;
  animeNewsNetwork: typeof animeNewsNetwork;
  look: typeof look;
};
export const LIVE: Sources = { fromLists, byIds, extras, casts, dataset, wikidata, animeNewsNetwork, look };

export type Report = { job: Job; checked: number; added: string[]; changed: string[]; removed: string[]; notes: string[] };

const DAY = 86_400_000;
const POPULAR = 1800;
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Two runs at once would undo each other's work. A run that has said nothing for three hours has crashed. */
async function begin(db: Database, job: Job) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`lock table ${syncRun} in exclusive mode`);
    const [other] = await tx.select().from(syncRun).where(and(isNull(syncRun.ok), sql`${syncRun.startedAt} > now() - interval '3 hours'`)).limit(1);
    if (other) throw new Error(`Another update (${other.job}) is still running. It started at ${other.startedAt.toISOString()}.`);
    const [run] = await tx.insert(syncRun).values({ job }).returning({ id: syncRun.id });
    return run!.id;
  });
}

export async function sync(db: Database, job: Job, from: Sources = LIVE, { now = Date.now(), slugs = [] as { id: number; slug: string }[] } = {}): Promise<Report> {
  const run = await begin(db, job);
  const notes: string[] = [];
  try {
    const report = await update(db, job, from, now, slugs, notes);
    await db.update(syncRun).set({ ok: true, finishedAt: new Date(), checked: report.checked, added: report.added.length, changed: report.changed.length, notes }).where(eq(syncRun.id, run));
    return report;
  } catch (error) {
    await db.update(syncRun).set({ ok: false, finishedAt: new Date(), notes: [...notes, (error as Error).message] }).where(eq(syncRun.id, run));
    throw error;
  }
}

async function update(db: Database, job: Job, from: Sources, now: number, slugs: { id: number; slug: string }[], notes: string[]): Promise<Report> {
  /** For sources we can do without for a day. */
  const optional = async <T>(name: string, ask: () => Promise<T>, otherwise: T): Promise<T> => {
    try { return await ask(); } catch (error) {
      notes.push(`${name} was skipped: ${(error as Error).message}`);
      return otherwise;
    }
  };

  const ours = await db.select({
    id: anime.id, slug: anime.slug, title: anime.title, type: anime.type, status: anime.status, start: anime.startDate, votes: anime.votes,
    popularity: anime.popularity, checkedAt: anime.checkedAt, castCheckedAt: anime.castCheckedAt, removedAt: anime.removedAt,
  }).from(anime);
  const known = new Map(ours.map((a) => [a.id, a]));
  const year = new Date(now).getUTCFullYear();

  /* ---- 1. Kitsu ---- */

  const lists = ({
    airing: [LISTS.airing],
    daily: [LISTS.airing, LISTS.upcoming, ...[year - 1, year, year + 1].map(LISTS.year), LISTS.popular(Math.ceil(POPULAR / 7 / 20) * 20, new Date(now).getUTCDay() * Math.ceil(POPULAR / 7 / 20) * 20)],
    // All-time popularity favours old shows, so also take the best known of each recent year.
    full: [LISTS.airing, LISTS.upcoming, ...[year - 3, year - 2, year - 1, year, year + 1].map(LISTS.year), LISTS.popular(POPULAR)],
  } satisfies Record<Job, List[]>)[job];
  const found = await from.fromLists(lists);
  if (found.size < 20) throw new Error(`Kitsu listed only ${found.size} anime`);

  const soon = dayOf(now + DAY);
  const due = ours.filter((a) =>
    !found.has(a.id) && (job === "full"
      || (!a.removedAt && a.status === "ONGOING")
      || (!a.removedAt && a.status === "UPCOMING" && a.start !== null && a.start <= soon)));
  if (job === "daily")
    due.push(...ours.filter((a) => !found.has(a.id) && !due.includes(a)).sort((a, b) => a.checkedAt.getTime() - b.checkedAt.getTime()).slice(0, Math.ceil(ours.length / 7)));
  const asked = due.map((a) => a.id);
  for (const [id, k] of await from.byIds(asked)) found.set(id, k);

  /* ---- 2. The other sources ---- */

  const open = job === "airing" ? new Map<number, DatasetFact>() : await optional("The open dataset", from.dataset, new Map<number, DatasetFact>());
  const wiki = job === "airing" ? new Map<string, WikidataFact>() : await optional("Wikidata", from.wikidata, new Map<string, WikidataFact>());

  // Everything connected to what we have, so release timelines have no holes.
  if (open.size) {
    const missing = new Set([...found.keys()].flatMap((id) => (open.get(id)?.related ?? []).filter((r) => r.id && r.major && !found.has(r.id) && !known.has(r.id)).map((r) => r.id!)));
    for (const [id, k] of await from.byIds([...missing].sort((a, b) => a - b))) found.set(id, k);
  }

  const facts = await loadFacts(db, job === "airing" ? [...found.keys()] : [...new Set([...found.keys(), ...known.keys()])]);
  const learn = (id: number, news: Facts) => facts.set(id, { ...facts.get(id), ...news });
  const learned: { [K in keyof Facts]-?: Map<number, NonNullable<Facts[K]>> } = { dataset: new Map(), kitsu: new Map(), wikidata: new Map(), ann: new Map() };
  const everyId = [...new Set([...found.keys(), ...known.keys()])];
  for (const id of open.size ? everyId : []) {
    const fact = open.get(id);
    if (fact) { learn(id, { dataset: fact }); learned.dataset.set(id, fact); }
  }

  // Whether something may be listed depends on its tags in the open dataset. Without them nothing new comes in, or it
  // might be taken down again by the next daily update.
  const current = (id: number) => known.has(id) && !known.get(id)!.removedAt;
  const listed = (id: number) => { const k = found.get(id); return k ? belongs(k, facts.get(id) ?? {}) && (current(id) || open.size > 0) : current(id); };
  const kept = [...found.values()].filter((k) => listed(k.id)).sort((a, b) => a.popularityRank! - b.popularityRank!);

  // Too new for the open dataset. While they are new, volunteers are still adding to them, so ask again now and then.
  const unknown = kept.filter((k) => !facts.get(k.id)?.dataset && (!facts.get(k.id)?.kitsu || (job !== "airing" && k.status !== "finished"))).map((k) => k.id);
  for (const [id, fact] of await optional("Studios of new anime", () => from.extras(unknown), new Map<number, KitsuExtra>())) { learn(id, { kitsu: fact }); learned.kitsu.set(id, fact); }

  for (const id of wiki.size ? everyId : []) {
    const f = facts.get(id);
    const fact = wiki.get(f?.dataset?.mal ?? f?.kitsu?.mal ?? "");
    if (fact) { learn(id, { wikidata: fact }); learned.wikidata.set(id, fact); }
  }

  if (job !== "airing") {
    const annId = (id: number) => facts.get(id)?.dataset?.ann ?? facts.get(id)?.kitsu?.ann;
    const recent = new Set(kept.filter((k) => k.status !== "finished" || (k.startDate ?? "") > dayOf(now - 365 * DAY)).map((k) => k.id));
    const last = new Map((await db.select({ id: sourceFact.animeId, at: sourceFact.checkedAt }).from(sourceFact).where(eq(sourceFact.source, "ann"))).map((r) => [r.id, r.at.getTime()]));
    const all = everyId.filter((id) => annId(id) && listed(id));
    const turn = [...all].sort((a, b) => (last.get(a) ?? 0) - (last.get(b) ?? 0)).slice(0, Math.ceil(all.length / 7));
    const ask = job === "full" ? all : [...new Set([...all.filter((id) => recent.has(id)), ...turn])];
    const answers = await optional("Anime News Network", () => from.animeNewsNetwork([...new Set(ask.map((id) => annId(id)!))]), new Map<string, AnnFact>());
    for (const id of ask) {
      const fact = answers.get(annId(id)!);
      if (fact) { learn(id, { ann: fact }); learned.ann.set(id, fact); }
    }
  }

  // People care about the cast of well-known and new shows. Look again once a month.
  const castDue = kept.filter((k) => {
    const at = known.get(k.id)?.castCheckedAt;
    return (k.popularityRank! <= 1000 || k.status === "current" || (k.startDate ?? "") >= `${year - 1}`) && (!at || (job !== "airing" && at.getTime() < now - 30 * DAY));
  }).slice(0, job === "full" ? undefined : 150);
  const roles = await optional("Characters", () => from.casts(castDue.map((k) => k.id)), new Map<number, KitsuRole[]>());

  /* ---- 3. Does it look right? ---- */

  const gone = asked.filter((id) => !found.has(id));
  const dropped = [...found.keys()].filter((id) => current(id) && !listed(id));
  const strange = kept.filter((k) => {
    const votes = Object.values(k.ratingFrequencies ?? {}).reduce((sum, n) => sum + Math.max(0, Number(n) || 0), 0);
    return (known.get(k.id)?.votes ?? 0) >= 100 && votes < known.get(k.id)!.votes / 2;
  });
  // A few are normal. Many at once mean a broken answer, not a changed world.
  const limit = Math.max(10, Math.ceil(found.size * 0.05));
  for (const [what, count] of [["missing", gone.length], ["no longer listable", dropped.length], ["without most of their votes", strange.length]] as const)
    if (count > limit) throw new Error(`Kitsu's answer looks wrong: ${count} anime are ${what}. Nothing was changed.`);

  /* ---- 4. Turn it into rows ---- */

  const names = new Names([...ours, ...slugs.filter(({ id }) => !known.has(id))]);
  const about = new Map(ours.filter((a) => !a.removedAt).map((a) => [a.id, { title: a.title, start: a.start }]));
  for (const k of kept) about.set(k.id, { title: names.give(k, facts.get(k.id) ?? {}).title, start: k.startDate });
  const shaped = new Map(kept.map((k) => [k.id, shapeAnime(k, facts.get(k.id) ?? {}, names, (id) => about.get(id))]));

  const siblings = await siblingLinks(db, kept, facts, shaped);
  const updates = new Map<number, Update>(kept.map((k) => {
    const row = shaped.get(k.id)!;
    const watch = withBorrowed({ title: row.main.title, film: k.subtype === "movie", links: ownLinks(k, facts.get(k.id) ?? {}) }, relatedIds(facts.get(k.id) ?? {}).flatMap((id) => siblings.get(id) ?? []));
    const cast = roles.get(k.id);
    return [k.id, { id: k.id, shaped: row, watch, opinions: shapeOpinions(row.main, facts.get(k.id) ?? {}), ...(cast && { cast: shapeCast(cast) }) }];
  }));
  // Another site may have news about an anime Kitsu was not asked about today.
  for (const id of new Set([...learned.dataset.keys(), ...learned.wikidata.keys(), ...learned.ann.keys()])) {
    const a = known.get(id);
    if (a && !a.removedAt && !found.has(id)) updates.set(id, { id, opinions: shapeOpinions(a, facts.get(id)!) });
  }

  /* ---- 5. Write it down ---- */

  const removed = [...gone, ...dropped].filter((id) => !known.get(id)!.removedAt);
  const { added, changed } = await db.transaction(async (tx) => {
    const result = await save(tx, [...updates.values()]);
    if (removed.length) await tx.update(anime).set({ removedAt: new Date(), changedAt: new Date() }).where(inArray(anime.id, removed));
    // Asked for, but not for listing. Without this they would be asked for first every day.
    if (asked.length) await tx.update(anime).set({ checkedAt: new Date() }).where(inArray(anime.id, asked));
    for (const source of ["dataset", "kitsu", "wikidata", "ann"] as const)
      await saveFacts(tx, source, new Map([...(learned[source] as Map<number, unknown>)].filter(([id]) => updates.has(id))));
    return result;
  });

  /* ---- 6. Artwork, which may take its time ---- */

  const seen = await pictures(db, from, job === "full" ? 5000 : 400);
  const slugOf = new Map((await db.select({ id: anime.id, slug: anime.slug }).from(anime)).map((a) => [a.id, a.slug]));
  const address = (ids: Iterable<number>) => [...new Set(ids)].map((id) => slugOf.get(id)!);
  return { job, checked: updates.size, added: address(added), changed: address([...changed, ...removed, ...seen]), removed: address(removed), notes };
}

/** What each related anime links to, from this run if it is part of it, else from the database. */
async function siblingLinks(db: Database, kept: KitsuAnime[], facts: Map<number, Facts>, shaped: Map<number, { main: { title: string } }>) {
  const siblings = new Map<number, Sibling>(kept.map((k) => [k.id, { id: k.id, title: shaped.get(k.id)!.main.title, film: k.subtype === "movie", links: ownLinks(k, facts.get(k.id) ?? {}) }]));
  const others = [...new Set(kept.flatMap((k) => relatedIds(facts.get(k.id) ?? {})))].filter((id) => !siblings.has(id));
  if (others.length)
    for (const row of await db.select({ id: anime.id, title: anime.title, type: anime.type, service: watchLink.service, url: watchLink.url, subs: watchLink.subs, dubs: watchLink.dubs })
      .from(anime).innerJoin(watchLink, eq(watchLink.animeId, anime.id))
      .where(and(inArray(anime.id, others), eq(watchLink.borrowed, false))).orderBy(asc(anime.id), asc(watchLink.service))) {
      const one = siblings.get(row.id) ?? { id: row.id, title: row.title, film: row.type === "MOVIE", links: [] };
      one.links.push({ service: row.service, url: row.url, subs: row.subs, dubs: row.dubs, borrowed: false });
      siblings.set(row.id, one);
    }
  return siblings;
}

/** Colours for every poster, and the details of wide art that may end up in the carousel. */
async function pictures(db: Database, from: Sources, most: number) {
  const posters = await db.select({ id: anime.id, poster: anime.poster }).from(anime)
    .where(and(isNull(anime.hue), isNull(anime.removedAt))).orderBy(asc(anime.popularity)).limit(most);
  const colors = await from.look(posters.map(({ id, poster }) => ({ id, paths: [poster[0]!] })), dominant);
  const covers = await db.select({ id: anime.id, cover: anime.cover }).from(anime).where(and(
    isNull(anime.coverWidth), isNull(anime.removedAt), sql`${anime.cover} is not null and ${anime.trailer} is not null and ${anime.score} >= 7.5`,
    or(lt(anime.popularity, 60), sql`${anime.startDate} > now() - interval '18 months'`),
  )).orderBy(asc(anime.popularity)).limit(120);
  const views = await from.look(covers.map(({ id, cover }) => ({ id, paths: [cover![2]!, cover![0]!] })), focus);
  if (colors.size)
    await db.execute(sql`update anime set hue = n.hue, chroma = n.chroma from json_to_recordset(${JSON.stringify([...colors].map(([id, c]) => ({ id, ...c })))}::json) as n(id int, hue smallint, chroma real) where anime.id = n.id`);
  if (views.size)
    await db.execute(sql`update anime set cover_width = n.w, cover_focus = n.f from json_to_recordset(${JSON.stringify([...views].map(([id, v]) => ({ id, w: v.coverWidth, f: v.coverFocus })))}::json) as n(id int, w int, f smallint) where anime.id = n.id`);
  return [...colors.keys(), ...views.keys()];
}
