/**
 * Kitsu's public API: what an anime is, when it airs, its episodes, artwork,
 * members' votes, cast and streaming links. It is run by volunteers, so we ask
 * twice at a time and pause in between.
 */
import { batches, get, inTurn } from "./request.ts";

const API = "https://kitsu.app/api/edge";
const PAGE = 20;
const PAUSE = 250;

type Link = { type: string; id: string };
type Item = { type: string; id: string; attributes: Record<string, unknown>; relationships: Record<string, { data?: Link | Link[] | null }> };
type Reply = { data: Item[]; included?: Item[] };
type Images = { original: string } & Partial<Record<"tiny" | "small" | "medium" | "large", string>>;

export type KitsuAnime = {
  id: number;
  canonicalTitle: string;
  titles: Record<string, string | null>;
  abbreviatedTitles: string[] | null;
  synopsis: string | null;
  subtype: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  nextRelease: string | null;
  tba: string | null;
  episodeCount: number | null;
  episodeLength: number | null;
  averageRating: string | null;
  ratingFrequencies: Record<string, string> | null;
  popularityRank: number | null;
  ratingRank: number | null;
  userCount: number;
  favoritesCount: number;
  ageRating: string | null;
  ageRatingGuide: string | null;
  nsfw: boolean;
  youtubeVideoId: string | null;
  posterImage: Images | null;
  coverImage: Images | null;
  categories: string[];
  links: { service: string | undefined; url: string; subs: string[] | null; dubs: string[] | null }[];
  episodes: { number: number | null; canonicalTitle: string | null; titles: Record<string, string> | null; synopsis: string | null; airdate: string | null; length: number | null; thumbnail: Images | null }[];
};

async function ask(query: Record<string, string | number>): Promise<{ data: Item[]; linked: (item: Item | undefined, name: string) => Item[] }> {
  const response = await get(`${API}/anime?${new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]))}`, { Accept: "application/vnd.api+json" });
  const { data, included = [] } = (await response.json()) as Reply;
  if (!Array.isArray(data)) throw new Error("Kitsu sent something that is not a list of anime");
  const byKey = new Map(included.map((item) => [`${item.type}:${item.id}`, item]));
  return {
    data,
    linked: (item, name) => [item?.relationships[name]?.data ?? []].flat().map((l) => byKey.get(`${l.type}:${l.id}`)).filter((i) => i !== undefined),
  };
}

const DETAILS = {
  include: "categories,streamingLinks.streamer,episodes",
  "fields[categories]": "title,slug",
  "fields[episodes]": "number,seasonNumber,canonicalTitle,titles,synopsis,airdate,length,thumbnail",
  "fields[streamingLinks]": "url,subs,dubs,streamer",
  "fields[streamers]": "siteName",
};

export type List = { count: number; from?: number; query: Record<string, string | number> };
export const LISTS = {
  airing: { count: 160, query: { sort: "popularityRank", "filter[status]": "current" } },
  upcoming: { count: 80, query: { sort: "popularityRank", "filter[status]": "upcoming" } },
  year: (year: number): List => ({ count: 160, query: { sort: "popularityRank", "filter[seasonYear]": year } }),
  popular: (count: number, from = 0): List => ({ count, from, query: { sort: "popularityRank" } }),
} as const;

async function details(queries: Record<string, string | number>[]) {
  const found = new Map<number, KitsuAnime>();
  await inTurn(queries, 2, async (query) => {
    const { data, linked } = await ask({ ...DETAILS, ...query, "page[limit]": PAGE });
    for (const item of data)
      found.set(Number(item.id), {
        ...(item.attributes as unknown as KitsuAnime),
        id: Number(item.id),
        categories: linked(item, "categories").map((c) => String(c.attributes.title).toLowerCase()),
        links: linked(item, "streamingLinks").map((l) => ({ ...(l.attributes as { url: string; subs: string[]; dubs: string[] }), service: linked(l, "streamer")[0]?.attributes.siteName as string | undefined })),
        episodes: linked(item, "episodes").map((e) => e.attributes as unknown as KitsuAnime["episodes"][number]),
      });
  }, PAUSE);
  return found;
}

export const fromLists = (lists: List[]) =>
  details(lists.flatMap(({ count, from = 0, query }) => Array.from({ length: Math.ceil(count / PAGE) }, (_, i) => ({ ...query, "page[offset]": from + i * PAGE }))));
export const byIds = (ids: number[]) => details(batches(ids, PAGE).map((group) => ({ "filter[id]": group.join(",") })));

/** For anime too new for the open dataset: who makes it, what it belongs to, and its number on other sites. */
export type KitsuExtra = { studios: string[]; producers: string[]; related: number[]; mal: string | null; anilist: string | null; ann: string | null };
export async function extras(ids: number[]) {
  const found = new Map<number, KitsuExtra>();
  await inTurn(batches(ids, 10), 2, async (group) => {
    const { data, linked } = await ask({
      include: "animeProductions.producer,mappings,mediaRelationships.destination",
      // The anime at the other end counts as an anime too, so this also keeps those short.
      "fields[anime]": "slug,animeProductions,mappings,mediaRelationships",
      "fields[mappings]": "externalSite,externalId",
      "fields[producers]": "name",
      "filter[id]": group.join(","),
      "page[limit]": PAGE,
    });
    for (const item of data) {
      const made = (role: string) => [...new Set(linked(item, "animeProductions").filter((p) => p.attributes.role === role).flatMap((p) => linked(p, "producer")).map((p) => String(p.attributes.name)))];
      const on = (site: string) => (linked(item, "mappings").find((m) => m.attributes.externalSite === site)?.attributes.externalId as string | undefined)?.match(/\d+/)?.[0] ?? null;
      found.set(Number(item.id), {
        studios: made("studio"),
        producers: made("producer"),
        // A character who appears elsewhere does not make two stories one.
        related: linked(item, "mediaRelationships").filter((r) => !["character", "other", "adaptation"].includes(String(r.attributes.role)))
          .flatMap((r) => [r.relationships.destination?.data ?? []].flat()).filter((d) => d.type === "anime").map((d) => Number(d.id)),
        mal: on("myanimelist/anime"),
        anilist: on("anilist/anime"),
        ann: on("animenewsnetwork"),
      });
    }
  }, PAUSE);
  return found;
}

export type KitsuRole = { id: number; name: string; image: string; main: boolean; japanese: { id: number; name: string } | null; english: { id: number; name: string } | null };
/** Replies list every background character. Keeps up to 14, main ones first. */
export async function casts(ids: number[]) {
  const found = new Map<number, KitsuRole[]>();
  await inTurn(batches(ids, 10), 2, async (group) => {
    const { data, linked } = await ask({
      include: "characters.character,characters.voices.person",
      "fields[anime]": "slug,characters",
      "fields[mediaCharacters]": "role,character,voices",
      "fields[characters]": "canonicalName,image",
      "fields[characterVoices]": "locale,person",
      "fields[people]": "name",
      "filter[id]": group.join(","),
      "page[limit]": PAGE,
    });
    for (const item of data) {
      const seen = new Set<number>();
      const roles = linked(item, "characters").flatMap((role) => {
        const character = linked(role, "character")[0];
        const image = character?.attributes.image as Images | null | undefined;
        if (!character || !image?.original || seen.has(Number(character.id))) return [];
        seen.add(Number(character.id));
        const voice = (...locales: string[]) => {
          for (const locale of locales) {
            const who = linked(role, "voices").filter((v) => v.attributes.locale === locale).flatMap((v) => linked(v, "person"))[0];
            if (who) return { id: Number(who.id), name: String(who.attributes.name) };
          }
          return null;
        };
        return [{
          id: Number(character.id),
          name: String(character.attributes.canonicalName),
          // The smaller copies of character pictures are damaged on Kitsu (washed out to outlines).
          image: image.original,
          main: role.attributes.role === "main",
          japanese: voice("ja_jp"),
          english: voice("en", "en_us"),
        }];
      });
      found.set(Number(item.id), roles.sort((a, b) => Number(b.main) - Number(a.main)).slice(0, 14));
    }
  }, PAUSE);
  return found;
}
