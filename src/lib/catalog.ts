import "server-only";
import { and, asc, count, desc, eq, exists, getTableColumns, getViewSelectedFields, gte, inArray, isNotNull, isNull, ne, notInArray, sql, type SQL } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getDb } from "@/db";
import {
  anime, animeCard, animeCharacter, animeGenre, animeStudio, character, critic, episode, outsideLink, outsideScore, person, relation, service, watchLink,
} from "@/db/schema";
import byHand from "../../content/featured.json";
import { getFilms } from "./films";
import { fold, typeName } from "./format";
import { sizedUrl } from "./media";
import type { Anime, AnimeDetails, AnimeType, Color, Genre, Related } from "./types";

/**
 * Reads the catalogue. Pages only use the functions exported here.
 *
 * Answers are kept until pipeline/sync.ts says that something changed, so most
 * visits never reach the database. ALL marks what depends on many titles, and
 * animeTag() what is about one of them. The day is a safety net.
 */
export const ALL = "catalogue";
export const animeTag = (slug: string) => `anime:${slug}`;
const DAY = 86_400;

// Scripts and tests have no cache, and while developing it would only confuse.
const caching = process.env.NODE_ENV === "production" && !process.env.VITEST;
function kept<A extends (string | number | string[] | undefined)[], R>(name: string, load: (...args: A) => Promise<R>, tags: (...args: A) => string[] = () => [ALL], seconds = DAY) {
  // BUILD is set in next.config.ts. A new version of the site may expect another shape, so it starts afresh.
  return cache((...args: A): Promise<R> =>
    caching ? unstable_cache(() => load(...args), [process.env.BUILD ?? "", name, JSON.stringify(args)], { tags: tags(...args), revalidate: seconds })() : load(...args));
}

/* ---- Cards ---- */

/** What a card shows. The rest of the view is for searching and choosing. */
const { names, show, coverWidth, coverFocus, ...fields } = getViewSelectedFields(animeCard);
type Row = Omit<Anime, "color" | "poster" | "cover" | "genres"> & { hue: number | null; chroma: number | null; poster: string[]; cover: string[] | null; genres: string[] };
const toCard = ({ hue, chroma, poster, cover, genres, ...row }: Row): Anime => ({
  ...row,
  poster: poster as Anime["poster"],
  cover: cover as Anime["cover"],
  genres: genres as Genre[],
  color: hue === null || chroma === null ? null : ([hue, chroma] satisfies Color),
});

const card = animeCard;
const byPopularity = asc(card.popularity);
const byScore = [desc(card.score), byPopularity];
const today = sql`(now() at time zone 'Asia/Tokyo')::date`;
const inGenre = (genre: string) => sql`exists (select from ${animeGenre} where ${animeGenre.animeId} = ${card.id} and ${animeGenre.genre} = ${genre})`;

/**
 * A row of cards with at most one title of each show, so that no series can
 * fill it: "distinct on" keeps the first of each in the order asked for.
 */
async function shelf(size: number, where: SQL | undefined, order: SQL[] = [byPopularity]): Promise<Anime[]> {
  const db = await getDb();
  const first = db.selectDistinctOn([card.show], { id: card.id }).from(card).where(where).orderBy(card.show, ...order);
  return (await db.select(fields).from(card).where(inArray(card.id, first)).orderBy(...order).limit(size)).map(toCard);
}

export const getTitle = kept("title", async (slug: string) => {
  const [row] = await (await getDb()).select(fields).from(card).where(eq(card.slug, slug)).limit(1);
  // The cache cannot tell "undefined" from "not there yet".
  return row ? toCard(row) : null;
}, (slug) => [animeTag(slug)]);

/** Several at once, for lists people made themselves. Never kept, because every list is different. */
export async function getTitles(slugs: string[]): Promise<Map<string, Anime>> {
  if (!slugs.length) return new Map();
  const rows = await (await getDb()).select(fields).from(card).where(inArray(card.slug, slugs));
  return new Map(rows.map((row) => [row.slug, toCard(row)]));
}

export const getSlugs = kept("slugs", async (limit?: number) => {
  const query = (await getDb()).select({ slug: card.slug }).from(card).orderBy(byPopularity).$dynamic();
  return (await (limit ? query.limit(limit) : query)).map((row) => row.slug);
});

/** Shows from the last few years that people follow most. */
export const getRecentHits = kept("recent", (size: number) => shelf(size, and(ne(card.status, "UPCOMING"), gte(card.year, new Date().getFullYear() - 1))));
export const getTopRated = kept("top", (size: number) => shelf(size, gte(card.votes, 3000), byScore));
export const getPopular = kept("popular", (size: number) => shelf(size, undefined));
export const getMovies = kept("movies", (size: number) => shelf(size, and(eq(card.type, "MOVIE"), gte(card.votes, 1500)), byScore));
export const getByGenre = kept("by-genre", (genre: Genre, size: number, skip: string[] = []) =>
  shelf(size, and(inGenre(genre), gte(card.score, 7.4), skip.length ? notInArray(card.slug, skip) : undefined)));
/** Popular shows with a trailer and wide art, after the most famous few that are everywhere already. */
export const getTrailers = kept("trailers", async (size: number) =>
  (await shelf(size + 8, and(isNotNull(card.cover), isNotNull(card.trailer)))).slice(8));

const HOUR = 3600;
/** Everything with a premiere still to come. */
export const getUpcoming = kept("upcoming", async () =>
  (await (await getDb()).select(fields).from(card).where(and(eq(card.status, "UPCOMING"), sql`${card.start} >= ${today}`)).orderBy(card.start, byPopularity)).map(toCard), undefined, HOUR);

/**
 * Series on air now, and a date on the weekday each one airs. For shows that
 * started within the last thirteen weeks, one broadcast season, that is the
 * premiere. Longer ones have often moved, so they need a known next episode.
 */
export const getOnAir = kept("on-air", async () => {
  const date = sql<string | null>`coalesce(${card.next}, case when ${card.start} >= ${today} - 91 then ${card.start}::text end)`;
  const rows = await (await getDb()).select({ ...fields, date }).from(card)
    .where(and(eq(card.status, "ONGOING"), ne(card.type, "MOVIE"), sql`${date} is not null`)).orderBy(byPopularity);
  return rows.map(({ date, ...row }) => ({ title: toCard(row), date: date! }));
}, undefined, HOUR);

/* ---- The opening carousel ---- */

export type Slide = Anime & { wide: number; name?: string };
const SLIDES = 8;
const ON_AIR = 3;
const CLASSICS = 2;
/** Where a picture is hard to crop, or a name too long, someone has had a look. */
const BY_HAND: Partial<Record<string, { name?: string; wide?: number }>> = byHand;

/**
 * Chosen from what is loved right now: recent hits and shows on air, all well
 * rated, with a trailer and wide art sharp enough to fill a screen. Two
 * classics join them, and change every week.
 */
export const getFeatured = kept("featured", async (): Promise<Slide[]> => {
  const db = await getDb();
  const seen: string[] = [];
  const pick = async (size: number, where: SQL, order: SQL = byPopularity) => {
    const good = and(gte(card.coverWidth, 1600), isNotNull(card.trailer), gte(card.score, 7.5), ne(card.blurb, ""), seen.length ? notInArray(card.show, seen) : undefined, where);
    const first = db.selectDistinctOn([card.show], { id: card.id }).from(card).where(good).orderBy(card.show, order);
    const rows = await db.select({ ...fields, show: card.show, focus: card.coverFocus }).from(card).where(inArray(card.id, first)).orderBy(order).limit(size);
    seen.push(...rows.map((row) => row.show));
    return rows.map(({ show, focus, ...row }): Slide => {
      const name = BY_HAND[row.slug]?.name ?? row.title.replace(/:? (Season \d+|\d+(?:st|nd|rd|th) Season).*$/i, "");
      // The measured place is that of one face. The middle is where artists put the group, so stay close to it.
      const wide = BY_HAND[row.slug]?.wide ?? Math.round(50 + ((focus ?? 50) - 50) * 0.4);
      return { ...toCard(row), wide, ...(name !== row.title && { name }) };
    });
  };
  // Popularity counts everyone who ever followed a title, so new shows get places of their own.
  const onAir = await pick(ON_AIR, and(eq(card.status, "ONGOING"), gte(card.votes, 50))!);
  const recent = await pick(SLIDES - CLASSICS - onAir.length, and(eq(card.status, "FINISHED"), sql`${card.start} >= ${today} - 540`)!);
  const classics = await pick(SLIDES - onAir.length - recent.length, sql`${card.popularity} <= 60 and ${card.start} < ${today} - 1500 and ${card.score} >= 8`,
    sql`md5(${card.id}::text || to_char(${today}, 'IYYY-IW'))`);
  // Take turns, beginning with the biggest hit.
  return [...Array.from({ length: SLIDES }, (_, i) => [recent[i], onAir[i]]).flat(), ...classics].filter((slide) => slide !== undefined);
}, undefined, HOUR);

/* ---- One anime ---- */

/** Everything else about it. One question to the database, however many tables it takes. */
export const getDetails = kept("details", async (slug: string): Promise<AnimeDetails | null> => {
  const db = await getDb();
  /** All rows of a table that belong to this anime, as one JSON list. */
  const rows = <T>(from: SQL) => sql<T[]>`coalesce((select json_agg(x) from (${from}) x), '[]'::json)`;
  const ja = sql`(select ${person.name} from ${person} where ${person.id} = ${animeCharacter.japaneseVoice})`;
  const en = sql`(select ${person.name} from ${person} where ${person.id} = ${animeCharacter.englishVoice})`;
  const own = getTableColumns(anime);
  const [row] = await db.select({
    synopsis: own.synopsis, synopsisSource: own.synopsisSource, end: own.endDate, season: own.season, age: own.age, ageNote: own.ageNote,
    synonyms: own.synonyms, voteCounts: own.voteCounts, criticsUrl: own.annUrl, scoreRank: own.scoreRank, fans: own.fans, favourites: own.favourites,
    makers: rows<{ studio: string; role: "studio" | "producer" }>(sql`select studio, role from ${animeStudio} where anime_id = ${anime.id} order by position`),
    watch: rows<AnimeDetails["watch"][number]>(sql`select w.service, w.url, s.cost, w.subs, w.dubs from ${watchLink} w join ${service} s on s.name = w.service where w.anime_id = ${anime.id} order by s.cost, w.borrowed, w.service`),
    scores: rows<AnimeDetails["scores"][number]>(sql`select site, url, value, out_of as "outOf", votes, as_of as date from ${outsideScore} where anime_id = ${anime.id} order by position`),
    pages: rows<AnimeDetails["pages"][number]>(sql`select site, url from ${outsideLink} where anime_id = ${anime.id} order by position`),
    critics: rows<AnimeDetails["critics"][number]>(sql`select title, url from ${critic} where anime_id = ${anime.id} order by position`),
    cast: rows<AnimeDetails["cast"][number]>(sql`select ${character.name}, ${animeCharacter.main}, ${character.image}, ${ja} as ja, ${en} as en from ${animeCharacter} join ${character} on ${character.id} = ${animeCharacter.characterId} where ${animeCharacter.animeId} = ${anime.id} order by ${animeCharacter.position}`),
    episodeList: rows<AnimeDetails["episodeList"][number]>(sql`select number, title, aired as date, minutes, synopsis, image from ${episode} where anime_id = ${anime.id} order by number`),
    // A new sequel knows what it follows before the older parts know about it, so look both ways.
    related: rows<Related & { poster: string[] | null; hue: number | null; chroma: number | null }>(sql`
      select distinct on (coalesce(o.id::text, r.title)) o.slug, coalesce(o.title, r.title) as title, coalesce(o.start_date::text, r.released) as date,
        coalesce(o.type, r.type) as type, coalesce(o.episodes, r.episodes) as episodes, o.poster, o.hue, o.chroma
      from (
        select other_id, title, released, type, episodes from ${relation} where anime_id = ${anime.id}
        union all
        select b.id, b.title, null, b.type, null from ${relation} back join ${anime} b on b.id = back.anime_id where back.other_id = ${anime.id}
      ) r left join ${anime} o on o.id = r.other_id and o.removed_at is null`),
  }).from(anime).where(eq(anime.slug, slug)).limit(1);
  if (!row) return null;
  const { makers, related, ...rest } = row;
  return {
    ...rest,
    studios: makers.filter((m) => m.role === "studio").map((m) => m.studio),
    producers: makers.filter((m) => m.role === "producer").map((m) => m.studio),
    related: related.map(({ hue, chroma, ...r }) => ({ ...r, color: hue === null || chroma === null ? null : ([hue, chroma] as Color) }))
      .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999")).slice(0, 24),
  };
}, (slug) => [animeTag(slug)]);

/** Titles sharing the most genres, with a nudge for the same studio and era. */
export const getSimilar = kept("similar", async (slug: string, size: number) => {
  const db = await getDb();
  // Reads the tables instead of the cards: most of a card is not needed to compare thousands of titles.
  const best = db.$with("best", { id: sql<number>`best_id`.as("best_id"), rank: sql<number>`best_rank`.as("best_rank") }).as(sql`
    with me as (select id, show, extract(year from start_date) as year from ${anime} where slug = ${slug}),
    mine as (select genre from ${animeGenre} where anime_id = (select id from me)),
    makers as (select studio from ${animeStudio} where role = 'studio' and anime_id = (select id from me) order by position limit 1),
    family as (
      select other_id as id from ${relation} where anime_id = (select id from me)
      union select anime_id from ${relation} where other_id = (select id from me)
    ),
    shared as (
      select anime_id as id, count(*) as genres, count(*) filter (where genre in (select genre from mine)) as same from ${animeGenre} group by anime_id
    ),
    ranked as (
      select a.id, a.show,
        s.same::float / greatest(1, s.genres + (select count(*) from mine) - s.same)
        + case when exists (select from ${animeStudio} b where b.anime_id = a.id and b.role = 'studio' and b.studio in (select studio from makers)) then 0.2 else 0 end
        + greatest(0, 0.15 - abs(coalesce(extract(year from a.start_date), 0) - coalesce(me.year, 0)) / 100.0)
        + a.score / 25 - log(greatest(a.popularity, 1)) / 30 as rank
      from ${anime} a cross join me join shared s on s.id = a.id
      where a.removed_at is null and a.score is not null and a.show <> me.show and a.id not in (select id from family where id is not null)
    )
    select id as best_id, rank as best_rank from (select distinct on (show) id, rank from ranked order by show, rank desc) one order by rank desc limit ${size}`);
  const rows = await db.with(best).select(fields).from(card).innerJoin(best, eq(best.id, card.id)).orderBy(desc(best.rank));
  return rows.map(toCard);
}, (slug) => [animeTag(slug)]);

/* ---- Browse ---- */

export const PAGE_SIZE = 42;

export type BrowseFilters = {
  genre?: string;
  type?: string;
  status?: string;
  decade?: number;
  service?: string;
  sort?: "popular" | "score" | "newest";
  page?: number;
};

const findPage = kept("browse", async (genre?: string, type?: string, status?: string, decade?: number, on?: string, sort?: string, page: number = 1) => {
  const db = await getDb();
  const where = and(
    genre ? inGenre(genre) : undefined,
    type ? eq(card.type, type as AnimeType) : undefined,
    status ? eq(card.status, status as Anime["status"]) : undefined,
    decade ? sql`${card.start} >= make_date(${decade}::int, 1, 1) and ${card.start} < make_date(${decade}::int + 10, 1, 1)` : undefined,
    on ? exists(db.select({ one: sql`1` }).from(watchLink).where(and(sql`${watchLink.animeId} = ${card.id}`, on === "any" ? undefined : eq(watchLink.service, on)))) : undefined,
  );
  const [found] = await db.select({ total: count() }).from(card).where(where);
  const total = found!.total;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const order = {
    // A handful of votes can give any title a perfect score, so ask for more.
    score: [desc(sql`${card.votes} >= 500`), sql`${card.score} desc nulls last`, byPopularity],
    newest: [sql`${card.start} desc nulls last`, byPopularity],
  }[sort ?? ""] ?? [byPopularity];
  const rows = await db.select(fields).from(card).where(where).orderBy(...order).limit(PAGE_SIZE).offset((current - 1) * PAGE_SIZE);
  return { total, pages, page: current, titles: rows.map(toCard) };
});
export const browse = ({ genre, type, status, decade, service, sort, page }: BrowseFilters) => findPage(genre, type, status, decade, service, sort === "popular" ? undefined : sort, page ?? 1);

export const getGenres = kept("genres", async () =>
  (await getDb()).select({ name: sql<Genre>`${animeGenre.genre}`, count: count() }).from(animeGenre).innerJoin(anime, and(eq(anime.id, animeGenre.animeId), isNull(anime.removedAt))).groupBy(animeGenre.genre).orderBy(animeGenre.genre));
export const getServices = kept("services", async () =>
  (await getDb()).select({ name: watchLink.service, count: count() }).from(watchLink).innerJoin(anime, and(eq(anime.id, watchLink.animeId), isNull(anime.removedAt))).groupBy(watchLink.service).orderBy(desc(count())));

/* ---- Search ---- */

/** 4 for the whole name, 3 for its beginning, 2 for the start of a word in it, 1 for anywhere. "names" holds one name a line. */
const matches = (names: string, q: string) => (names.includes(`\n${q}\n`) ? 4 : names.includes(`\n${q}`) ? 3 : names.includes(` ${q}`) ? 2 : names.includes(q) ? 1 : 0);

/** Left out when comparing, so that "academia more" finds "Academia: More" and "rezero" finds "Re:ZERO". */
const MARKS = " !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~‐–—‘’“”…・·☆★♥♡×、。「」『』！？：〜～";
const bare = (text: string) => [...text].filter((letter) => !MARKS.includes(letter)).join("");

export async function search(query: string, size = 8) {
  const q = fold(query.trim());
  if (!q) return [];
  const short = bare(q);
  const at = (part: string) => sql`position(${part} in ${card.names}) > 0`;
  // Three letters without their spaces turn up in the middle of too many names, so those must begin one.
  const atBare = (part: string) => (short ? sql`position(${part} in translate(${card.names}, ${MARKS}, '')) > 0` : sql`false`);
  const loosely = atBare(short.length > 3 ? short : `\n${short}`);
  const rank = sql<number>`case when ${at(`\n${q}\n`)} or ${atBare(`\n${short}\n`)} then 4 when ${at(`\n${q}`)} or ${atBare(`\n${short}`)} then 3 when ${at(` ${q}`)} then 2 else 1 end`;
  const rows = await (await getDb())
    .select({ slug: card.slug, title: card.title, native: card.native, year: card.year, poster: card.poster, score: card.score, type: card.type, rank })
    .from(card).where(sql`${at(q)} or ${loosely}`).orderBy(desc(rank), byPopularity).limit(size);
  const titles = rows.map((t) => ({ ...t, poster: sizedUrl(t.poster[0]!, "list"), type: typeName(t.type), playable: false }));
  const films = getFilms().map((f) => ({
    slug: f.slug, title: f.title, native: f.native, year: f.year as number | null, poster: `${f.stills[0]!.base}-320.webp`,
    score: null as number | null, type: "Free film", playable: true, rank: matches(`\n${fold(f.title)}\n${fold(f.native ?? "")}\n`, q),
  }));
  // Equal matches keep their order, which is by popularity.
  return [...titles, ...films]
    .filter((r) => r.rank > 0)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, size)
    .map(({ rank, ...result }) => result);
}
export type SearchResult = Awaited<ReturnType<typeof search>>[number];
