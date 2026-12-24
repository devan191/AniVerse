import { sql } from "drizzle-orm";
import {
  boolean, check, date, index, integer, jsonb, numeric, pgEnum, pgTable, pgView, primaryKey, real, smallint, text, timestamp,
} from "drizzle-orm/pg-core";

/**
 * The catalogue. pipeline/sync.ts writes it, the site only reads it.
 * Genres, studios and services are known by name, so their names are the keys.
 */

export const animeType = pgEnum("anime_type", ["TV", "MOVIE", "OVA", "ONA", "SPECIAL", "UNKNOWN"]);
export const animeStatus = pgEnum("anime_status", ["FINISHED", "ONGOING", "UPCOMING", "UNKNOWN"]);
export const animeSeason = pgEnum("anime_season", ["WINTER", "SPRING", "SUMMER", "FALL"]);

const when = (name: string) => timestamp(name, { withTimezone: true });
const list = (name: string) => text(name).array().notNull().default(sql`'{}'`);

export const anime = pgTable("anime", {
  /** Kitsu's number for it. */
  id: integer("id").primaryKey(),
  /** Its address here. Never changes, even if the title does, because people link to it. */
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  romaji: text("romaji").notNull(),
  native: text("native"),
  synonyms: list("synonyms"),
  type: animeType("type").notNull(),
  status: animeStatus("status").notNull(),
  startDate: date("start_date", { mode: "string" }),
  endDate: date("end_date", { mode: "string" }),
  season: animeSeason("season"),
  episodes: integer("episodes"),
  minutes: integer("minutes"),
  nextEpisode: when("next_episode"),
  synopsis: text("synopsis").notNull(),
  synopsisSource: text("synopsis_source"),
  blurb: text("blurb").notNull(),
  age: text("age"),
  ageNote: text("age_note"),
  /** Average of Kitsu's members, and how many gave 1, 2, 3 and so on up to 10. */
  score: numeric("score", { precision: 3, scale: 1, mode: "number" }),
  votes: integer("votes").notNull(),
  voteCounts: integer("vote_counts").array().notNull(),
  popularity: integer("popularity").notNull(),
  scoreRank: integer("score_rank"),
  fans: integer("fans").notNull(),
  favourites: integer("favourites").notNull(),
  /** YouTube video ID of the official trailer. */
  trailer: text("trailer"),
  /** Paths on the artwork server, small to large. */
  poster: text("poster").array().notNull(),
  cover: text("cover").array(),
  /** Real width of the wide art, and how far from the left its subject is, in percent. */
  coverWidth: integer("cover_width"),
  coverFocus: smallint("cover_focus"),
  /** The colour its poster is remembered by. */
  hue: smallint("hue"),
  chroma: real("chroma"),
  /** Its entry at Anime News Network, whose terms ask for a link. */
  annUrl: text("ann_url"),
  /** Shared by every season and film of one show. */
  show: text("show").notNull(),
  /** Every title in lower case without accents, one per line, for search. */
  names: text("names").notNull(),
  /** A fingerprint of each part, so a sync writes only what changed. */
  prints: jsonb("prints").$type<Record<string, string>>().notNull().default({}),
  /** Set when Kitsu removes it. Its page goes, but what people wrote is kept. */
  removedAt: when("removed_at"),
  checkedAt: when("checked_at").notNull().defaultNow(),
  castCheckedAt: when("cast_checked_at"),
  changedAt: when("changed_at").notNull().defaultNow(),
  createdAt: when("created_at").notNull().defaultNow(),
}, (t) => [
  index("anime_popularity").on(t.popularity),
  index("anime_status").on(t.status, t.popularity),
  index("anime_start").on(t.startDate),
  index("anime_score").on(t.score),
  index("anime_show").on(t.show, t.popularity),
  index("anime_checked").on(t.checkedAt),
  check("anime_score_range", sql`${t.score} between 1 and 10`),
  check("anime_ten_counts", sql`cardinality(${t.voteCounts}) = 10`),
  check("anime_three_posters", sql`cardinality(${t.poster}) = 3`),
]);

const of = () => integer("anime_id").notNull().references(() => anime.id, { onDelete: "cascade" });
const position = () => smallint("position").notNull();

export const genre = pgTable("genre", { name: text("name").primaryKey() });
export const animeGenre = pgTable("anime_genre", {
  animeId: of(),
  genre: text("genre").notNull().references(() => genre.name),
  position: position(),
}, (t) => [primaryKey({ columns: [t.animeId, t.genre] }), index("anime_genre_genre").on(t.genre, t.animeId)]);

export const studio = pgTable("studio", { name: text("name").primaryKey() });
export const studioRole = pgEnum("studio_role", ["studio", "producer"]);
export const animeStudio = pgTable("anime_studio", {
  animeId: of(),
  studio: text("studio").notNull().references(() => studio.name),
  role: studioRole("role").notNull(),
  position: position(),
}, (t) => [primaryKey({ columns: [t.animeId, t.role, t.studio] }), index("anime_studio_studio").on(t.studio)]);

export const serviceCost = pgEnum("service_cost", ["free", "subscription"]);
export const service = pgTable("service", { name: text("name").primaryKey(), cost: serviceCost("cost").notNull() });
export const watchLink = pgTable("watch_link", {
  animeId: of(),
  service: text("service").notNull().references(() => service.name),
  url: text("url").notNull(),
  subs: list("subs"),
  dubs: list("dubs"),
  /** Taken from another season of the same show, because services give a show one page. */
  borrowed: boolean("borrowed").notNull().default(false),
}, (t) => [primaryKey({ columns: [t.animeId, t.service] }), index("watch_link_service").on(t.service)]);

export const episode = pgTable("episode", {
  animeId: of(),
  number: integer("number").notNull(),
  title: text("title"),
  aired: date("aired", { mode: "string" }),
  minutes: integer("minutes"),
  synopsis: text("synopsis"),
  image: text("image"),
}, (t) => [primaryKey({ columns: [t.animeId, t.number] })]);

export const character = pgTable("character", { id: integer("id").primaryKey(), name: text("name").notNull(), image: text("image").notNull() });
export const person = pgTable("person", { id: integer("id").primaryKey(), name: text("name").notNull() });
export const animeCharacter = pgTable("anime_character", {
  animeId: of(),
  characterId: integer("character_id").notNull().references(() => character.id),
  main: boolean("main").notNull(),
  position: position(),
  japaneseVoice: integer("japanese_voice").references(() => person.id),
  englishVoice: integer("english_voice").references(() => person.id),
}, (t) => [primaryKey({ columns: [t.animeId, t.characterId] }), index("anime_character_character").on(t.characterId)]);

/** Prequels, sequels and spin-offs. Some are not in the catalogue, so they bring their own title. */
export const relation = pgTable("relation", {
  animeId: of(),
  position: position(),
  /** No foreign key: the other one may join the catalogue later, and is then linked by itself. */
  otherId: integer("other_id"),
  title: text("title").notNull(),
  /** A full date, or only a year. */
  released: text("released"),
  type: animeType("type").notNull(),
  episodes: integer("episodes"),
}, (t) => [primaryKey({ columns: [t.animeId, t.position] }), index("relation_other").on(t.otherId)]);

/** What another site thinks, on its own scale. */
export const outsideScore = pgTable("outside_score", {
  animeId: of(),
  site: text("site").notNull(),
  url: text("url").notNull(),
  value: numeric("value", { precision: 4, scale: 1, mode: "number" }).notNull(),
  outOf: smallint("out_of").notNull(),
  votes: integer("votes"),
  asOf: date("as_of", { mode: "string" }),
  position: position(),
}, (t) => [
  primaryKey({ columns: [t.animeId, t.site] }),
  check("outside_score_range", sql`${t.value} between 0 and ${t.outOf} and ${t.outOf} in (10, 100)`),
]);
/** Its page on a site whose score we do not have, or may not repeat. */
export const outsideLink = pgTable("outside_link", {
  animeId: of(), site: text("site").notNull(), url: text("url").notNull(), position: position(),
}, (t) => [primaryKey({ columns: [t.animeId, t.site] })]);
export const critic = pgTable("critic", {
  animeId: of(), url: text("url").notNull(), title: text("title").notNull(), position: position(),
}, (t) => [primaryKey({ columns: [t.animeId, t.url] })]);

/**
 * What each source last told us about an anime, as it said it. When a source is
 * down, its last answer is used again instead of losing what it knew.
 */
export const sourceFact = pgTable("source_fact", {
  animeId: of(),
  source: text("source").notNull(),
  body: jsonb("body").notNull(),
  checkedAt: when("checked_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.animeId, t.source] }), index("source_fact_checked").on(t.source, t.checkedAt)]);

/** A diary of the automatic updates. */
export const syncRun = pgTable("sync_run", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  job: text("job").notNull(),
  startedAt: when("started_at").notNull().defaultNow(),
  finishedAt: when("finished_at"),
  /** Null while it runs. */
  ok: boolean("ok"),
  checked: integer("checked").notNull().default(0),
  added: integer("added").notNull().default(0),
  changed: integer("changed").notNull().default(0),
  /** What went wrong, and which sources were skipped. */
  notes: list("notes"),
}, (t) => [index("sync_run_started").on(t.startedAt)]);

/** What cards, shelves and search show. One row per anime people can open. */
export const animeCard = pgView("anime_card", {
  id: integer("id").notNull(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  romaji: text("romaji").notNull(),
  native: text("native"),
  type: animeType("type").notNull(),
  status: animeStatus("status").notNull(),
  year: integer("year"),
  start: date("start", { mode: "string" }),
  episodes: integer("episodes"),
  minutes: integer("minutes"),
  score: numeric("score", { mode: "number" }),
  votes: integer("votes").notNull(),
  popularity: integer("popularity").notNull(),
  next: text("next"),
  blurb: text("blurb").notNull(),
  trailer: text("trailer"),
  poster: text("poster").array().notNull(),
  cover: text("cover").array(),
  hue: smallint("hue"),
  chroma: real("chroma"),
  show: text("show").notNull(),
  names: text("names").notNull(),
  coverWidth: integer("cover_width"),
  coverFocus: smallint("cover_focus"),
  genres: text("genres").array().notNull(),
  studio: text("studio"),
  services: text("services").array().notNull(),
}).as(sql`
  select a.id, a.slug, a.title, a.romaji, a.native, a.type, a.status,
    extract(year from a.start_date)::int as year, a.start_date as start,
    a.episodes, a.minutes, a.score, a.votes, a.popularity,
    to_char(a.next_episode at time zone 'Asia/Tokyo', 'YYYY-MM-DD') as next,
    a.blurb, a.trailer, a.poster, a.cover, a.hue, a.chroma, a.show, a.names, a.cover_width, a.cover_focus,
    array(select g.genre from anime_genre g where g.anime_id = a.id order by g.position) as genres,
    (select s.studio from anime_studio s where s.anime_id = a.id and s.role = 'studio' order by s.position limit 1) as studio,
    array(select w.service from watch_link w join service v on v.name = w.service where w.anime_id = a.id order by v.cost, w.service) as services
  from anime a
  where a.removed_at is null
`);
