/**
 * Turns what the sources say about an anime into the rows we keep. Nothing here
 * touches the network or the database, so every rule can be tested by itself.
 */
import { fold } from "../src/lib/format.ts";
import type { AnimeSeason, AnimeStatus, AnimeType, Genre } from "../src/lib/types.ts";
import type { AnnFact } from "./sources/ann.ts";
import { isAdvert, type DatasetFact } from "./sources/dataset.ts";
import type { KitsuAnime, KitsuExtra, KitsuRole } from "./sources/kitsu.ts";
import type { WikidataFact, WikidataSite } from "./sources/wikidata.ts";

export type Facts = { dataset?: DatasetFact; kitsu?: KitsuExtra; wikidata?: WikidataFact; ann?: AnnFact };

// Only these tags reliably mark adult titles. Others look like it but do not:
// the dataset tags Monster "pornography" and Evangelion "nudity".
const ADULT = ["hentai", "erotica", "18 restricted"];

/** Dataset tag or Kitsu category -> the genre name we show. */
const GENRES = new Map(
  Object.entries({
    Action: ["action"],
    Adventure: ["adventure"],
    Comedy: ["comedy", "slapstick", "parody"],
    Drama: ["drama", "tragedy"],
    Fantasy: ["fantasy", "contemporary fantasy", "urban fantasy", "high fantasy", "isekai"],
    Historical: ["historical"],
    Horror: ["horror"],
    Mecha: ["mecha", "robots", "robot"],
    Music: ["music", "idol"],
    Mystery: ["mystery", "crime", "detective"],
    Psychological: ["psychological"],
    Romance: ["romance"],
    "Sci-fi": ["sci-fi", "sci fi", "science fiction", "science-fiction", "space"],
    "Slice of life": ["slice of life", "daily life", "iyashikei"],
    Sports: ["sports"],
    Supernatural: ["supernatural", "demons", "ghosts", "vampires"],
  } satisfies Record<Genre, string[]>).flatMap(([genre, tags]) => tags.map((tag) => [tag, genre as Genre] as const)),
);

/** Services that still exist, what watching there costs, and where their links must lead. Volunteers add the links. */
export const SERVICES: Record<string, { cost: "free" | "subscription"; hosts: string[]; kitsu?: string }> = {
  Crunchyroll: { cost: "subscription", hosts: ["crunchyroll.com"] },
  Netflix: { cost: "subscription", hosts: ["netflix.com"] },
  Hulu: { cost: "subscription", hosts: ["hulu.com"] },
  HIDIVE: { cost: "subscription", hosts: ["hidive.com"] },
  "Prime Video": { cost: "subscription", hosts: ["amazon.com", "primevideo.com"], kitsu: "Amazon" },
  Tubi: { cost: "free", hosts: ["tubitv.com"], kitsu: "TubiTV" },
  YouTube: { cost: "free", hosts: ["youtube.com", "youtu.be"] },
};
const serviceOf = new Map(Object.entries(SERVICES).map(([name, { kitsu = name }]) => [kitsu, name]));

const STATUS: Record<string, AnimeStatus> = { current: "ONGOING", finished: "FINISHED", upcoming: "UPCOMING", tba: "UPCOMING", unreleased: "UPCOMING" };
const TYPES: Record<string, AnimeType> = { TV: "TV", movie: "MOVIE", OVA: "OVA", ONA: "ONA", special: "SPECIAL" };
const AGES: Record<string, string> = { G: "All ages", PG: "13+", R: "17+" };
const SEASONS: AnimeSeason[] = ["WINTER", "SPRING", "SUMMER", "FALL"];

const titleCase = (text: string) => text.replace(/(^|[\s.-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
const studioName = (name: string) => titleCase(name).replace(/,? (Inc|Co|Ltd|Corp)\b.*$/i, "");
const unique = <T>(items: T[]) => [...new Set(items)];
export const slugify = (text: string) =>
  text.normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");
export const shorten = (text: string, limit: number) => {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "")}…`;
};
// "Season 2 -Arise from the Shadow-" is how Japanese titles mark a subtitle. English uses a colon.
const clean = (title: string) => title.replace(/’/g, "'").replace(/\s+/g, " ").trim().replace(/:? [-~](\S.*\S)[-~]$/, ": $1");
const usable = (title: string | null | undefined) => (title && /[a-z]/i.test(title) ? title : null);
// New uploads come back as links that expire. The same path works on the media host for good.
const media = (url: string | null | undefined) => (url ? new URL(url).pathname.slice(1) : null);

/** Names every season and film of one show alike: "Attack on Titan Season 3 Part 2" and "Attack on Titan". */
export const showOf = (title: string) =>
  title.toLowerCase().split(/[:(]| season | part | movie| 2nd | \d(?:nd|rd|th) | -/)[0]!.replace(/[^a-z0-9]+/g, "").slice(0, 14);
/** Stricter than showOf: only a season number may differ. */
const seriesName = (title: string) => title.replace(/ (Season \d+|\(\d{4}\)).*$/, "");

export function belongs(k: KitsuAnime, { dataset }: Facts) {
  if (!k.canonicalTitle || !k.popularityRank || !k.posterImage || k.nsfw || k.ageRating === "R18" || k.subtype === "music") return false;
  if (!k.startDate && !k.tba && k.status !== "upcoming") return false;
  if (isAdvert(k.canonicalTitle) || (k.status === "current" && (k.episodeLength ?? 24) < 4)) return false;
  if (ADULT.some((tag) => dataset?.tags.includes(tag) || k.categories.includes(tag))) return false;
  // Fan-service shows are listed only if they are also well rated.
  const ecchi = dataset?.tags.includes("ecchi") || k.categories.includes("ecchi");
  return !ecchi || Number(k.averageRating ?? 0) >= 74;
}

export const englishName = (k: KitsuAnime, { wikidata }: Facts) =>
  clean(usable(k.titles.en) ?? usable(k.titles.en_us) ?? wikidata?.english ?? k.canonicalTitle);

/** Which names and addresses are taken. One per run, filled from the database. */
export class Names {
  private slugs = new Map<number, string>();
  private takenSlugs = new Set<string>();
  private titles = new Map<string, number>();

  constructor(known: { id: number; slug: string; title?: string }[]) {
    for (const { id, slug, title } of known) {
      this.slugs.set(id, slug);
      this.takenSlugs.add(slug);
      if (title) this.titles.set(title, id);
    }
  }

  give(k: KitsuAnime, facts: Facts) {
    const english = englishName(k, facts);
    const year = k.startDate?.slice(0, 4);
    let slug = this.slugs.get(k.id);
    if (!slug) {
      const base = slugify(english) || slugify(k.canonicalTitle) || `anime-${k.id}`;
      slug = base;
      if (this.takenSlugs.has(slug) && year) slug = `${base}-${year}`;
      for (let n = 2; this.takenSlugs.has(slug); n++) slug = `${base}-${n}`;
      this.slugs.set(k.id, slug);
      this.takenSlugs.add(slug);
    }
    // Two halves of one season can share an English title, so tell them apart.
    const free = (name: string) => (this.titles.get(name) ?? k.id) === k.id;
    const title = [english, clean(k.canonicalTitle), `${english} (${year ?? "upcoming"})`].find(free) ?? english;
    this.titles.set(title, k.id);
    return { slug, title };
  }
}

export type Watch = { service: string; url: string; subs: string[]; dubs: string[]; borrowed: boolean };

function officialUrl(service: string, link: string) {
  const url = URL.parse(/^https?:/.test(link) ? link : `https://${link}`);
  if (!url || !SERVICES[service]!.hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) return null;
  url.protocol = "https:";
  if (url.hostname === "beta.crunchyroll.com") url.hostname = "www.crunchyroll.com";
  return url.href;
}

/** Links recorded on this very anime. */
export function ownLinks(k: KitsuAnime, { wikidata }: Facts): Watch[] {
  const links = new Map<string, Watch>();
  const add = (service: string | undefined, url: string, subs: string[] | null = [], dubs: string[] | null = []) => {
    const address = service && url && officialUrl(service, url);
    if (address && !links.has(service)) links.set(service, { service, url: address, subs: subs ?? [], dubs: dubs ?? [], borrowed: false });
  };
  if (wikidata?.crunchyroll) add("Crunchyroll", `https://www.crunchyroll.com/series/${wikidata.crunchyroll}`);
  if (wikidata?.netflix) add("Netflix", `https://www.netflix.com/title/${wikidata.netflix}`);
  for (const { service, url, subs, dubs } of k.links) add(serviceOf.get(service ?? ""), url, subs, dubs);
  return [...links.values()];
}

/** Another anime, as far as borrowing its links needs to know it. */
export type Sibling = { id: number; title: string; film: boolean; links: Watch[] };

/**
 * Services give a whole show one page, but it is often recorded on only one
 * season. Borrows it from a season of the same show, never from a spin-off.
 */
export function withBorrowed(me: { title: string; film: boolean; links: Watch[] }, siblings: Sibling[]) {
  const links = new Map(me.links.map((link) => [link.service, link]));
  if (!me.film)
    for (const other of [...siblings].sort((a, b) => a.id - b.id))
      if (!other.film && seriesName(other.title) === seriesName(me.title))
        for (const link of other.links) if (!links.has(link.service)) links.set(link.service, { ...link, borrowed: true });
  return [...links.values()];
}

/** Kitsu counts votes from 2 to 20. Shows them as 1 to 10. */
export function voteCounts(frequencies: KitsuAnime["ratingFrequencies"]) {
  const counts = Array<number>(10).fill(0);
  for (const [value, count] of Object.entries(frequencies ?? {})) {
    const step = Math.ceil(Number(value) / 2);
    // Kitsu's own counters sometimes drift below zero.
    if (step >= 1 && step <= 10) counts[step - 1]! += Math.max(0, Number(count) || 0);
  }
  return counts;
}

export const relatedIds = ({ dataset, kitsu }: Facts) =>
  dataset ? dataset.related.flatMap((r) => r.id ?? []) : (kitsu?.related ?? []);

/** Prequels, sequels and spin-offs, in the order they came out. "known" is what we list, with its dates. */
function relations(id: number, { dataset, kitsu }: Facts, known: (id: number) => { title: string; start: string | null } | undefined) {
  const parts = dataset
    ? dataset.related.filter((r) => r.id !== id && ((r.major && r.released) || (r.id && known(r.id))))
    : (kitsu?.related ?? []).filter((other) => other !== id && known(other)).map((other) => ({ id: other, title: known(other)!.title, released: null, type: "UNKNOWN" as const, episodes: null }));
  const released = (r: (typeof parts)[number]) => (r.id && known(r.id)?.start) || r.released;
  return parts
    .map((r) => ({ otherId: r.id, title: r.title, released: released(r), type: r.type, episodes: r.episodes }))
    .sort((a, b) => (a.released ?? "9999").localeCompare(b.released ?? "9999") || a.title.localeCompare(b.title))
    .slice(0, 24);
}

export function shapeAnime(k: KitsuAnime, facts: Facts, names: Names, known: (id: number) => { title: string; start: string | null } | undefined) {
  const { dataset, kitsu, wikidata } = facts;
  const { slug, title } = names.give(k, facts);
  const [, text = "", source] = (k.synopsis ?? "").trim().match(/^([\s\S]*?)\s*(?:[([](?:Source|Written by)\s*:?\s*([^)\]]+)[)\]]\s*)?$/i) ?? [];
  const synopsis = text.replace(/\r/g, "").replace(/\n{2,}/g, "\n\n").trim();
  const romaji = clean(k.titles.en_jp || k.canonicalTitle);
  const nativeTitle = k.titles.ja_jp || wikidata?.native;
  const native = nativeTitle ? clean(nativeTitle) : null;
  const month = Number(k.startDate?.slice(5, 7));
  const counts = voteCounts(k.ratingFrequencies);
  const synonyms = unique([k.canonicalTitle, ...(k.abbreviatedTitles ?? [])].filter(Boolean).map(clean)).filter((t) => t !== title && t !== romaji).slice(0, 5);
  const { posterImage: p, coverImage: c } = k;
  const made = (list: string[] | undefined, role: "studio" | "producer", limit: number) =>
    unique((list ?? []).map(studioName)).slice(0, limit).map((studio) => ({ studio, role }));
  const episodes = new Map(k.episodes.filter((e) => e.number).sort((a, b) => a.number! - b.number!).map((e) => [e.number!, e] as const));

  return {
    main: {
      id: k.id,
      slug,
      title,
      romaji,
      native,
      synonyms,
      type: TYPES[k.subtype] ?? "UNKNOWN",
      status: STATUS[k.status] ?? "UNKNOWN",
      startDate: k.startDate ?? null,
      endDate: k.endDate ?? null,
      season: dataset?.season ?? (month ? SEASONS[Math.floor((month - 1) / 3)]! : null),
      episodes: k.episodeCount ?? null,
      minutes: k.episodeLength || null,
      nextEpisode: k.nextRelease ? new Date(k.nextRelease) : null,
      synopsis,
      synopsisSource: source?.trim() ?? null,
      blurb: shorten(synopsis.replace(/\s+/g, " "), 170),
      age: AGES[k.ageRating ?? ""] ?? null,
      ageNote: k.ageRatingGuide || null,
      score: k.averageRating ? Math.max(1, Math.round(Number(k.averageRating)) / 10) : null,
      votes: counts.reduce((a, b) => a + b, 0),
      voteCounts: counts,
      popularity: k.popularityRank!,
      scoreRank: k.ratingRank ?? null,
      fans: k.userCount,
      favourites: k.favoritesCount,
      // Some volunteers enter the whole address instead of the ID.
      trailer: /(?:^|v=|youtu\.be\/|embed\/)([\w-]{11})(?=$|[?&#])/.exec(k.youtubeVideoId ?? "")?.[1] ?? null,
      poster: [p!.small, p!.medium, p!.large].map((url) => media(url ?? p!.original)!),
      cover: c?.small && c.large ? [media(c.small)!, media(c.large)!, media(c.original)!] : null,
      show: showOf(title),
      names: `\n${unique([title, romaji, native, ...synonyms].filter((n) => n !== null).map(fold)).join("\n")}\n`,
    },
    genres: unique([...(dataset?.tags ?? []), ...k.categories].flatMap((tag) => GENRES.get(tag) ?? [])).slice(0, 7),
    studios: [...made(dataset?.studios.length ? dataset.studios : kitsu?.studios, "studio", 3), ...made(dataset?.producers.length ? dataset.producers : kitsu?.producers, "producer", 6)],
    episodes: [...episodes.values()].map((e) => ({
      number: e.number!,
      title: clean(e.titles?.en || e.titles?.en_us || e.canonicalTitle || "") || null,
      aired: e.airdate || null,
      minutes: e.length || null,
      synopsis: e.synopsis ? shorten(e.synopsis.replace(/\s*\(Source:[^)]*\)\s*$/i, "").replace(/\s+/g, " "), 240) : null,
      image: media(e.thumbnail?.medium ?? e.thumbnail?.small ?? e.thumbnail?.original),
    })),
    relations: relations(k.id, facts, known),
  };
}
export type Shaped = ReturnType<typeof shapeAnime>;

/** Fewer votes than this say more about the voters than about the anime. */
const ENOUGH = 20;

/** Scores, reviews and pages elsewhere. */
export function shapeOpinions({ type, status }: { type: AnimeType; status: AnimeStatus }, { dataset, kitsu, wikidata: w, ann }: Facts) {
  const film = type === "MOVIE";
  // A film's page on a series, or the other way round, is about something else.
  const right = (path: string | undefined) => path && (film ? /^(m|movie)\// : /^tv\//).test(path);
  const mal = dataset?.mal ?? kitsu?.mal;
  const anilist = dataset?.anilist ?? kitsu?.anilist;
  const annId = dataset?.ann ?? kitsu?.ann;
  const annUrl = annId ? `https://www.animenewsnetwork.com/encyclopedia/anime.php?id=${annId}` : null;
  const pages: Record<string, string | false | undefined | null> = {
    IMDb: /^tt\d+$/.test(w?.imdb ?? "") && `https://www.imdb.com/title/${w!.imdb}/`,
    "Rotten Tomatoes": right(w?.rotten) && `https://www.rottentomatoes.com/${w!.rotten}`,
    Metacritic: right(w?.metacritic) && `https://www.metacritic.com/${w!.metacritic}`,
    MyAnimeList: mal && `https://myanimelist.net/anime/${mal}`,
    AniList: anilist && `https://anilist.co/anime/${anilist}`,
    Letterboxd: film && w?.letterboxd && `https://letterboxd.com/film/${w.letterboxd}/`,
  };
  const scores: { site: string; url: string; value: number; outOf: 10 | 100; votes: number | null; asOf: string | null }[] = [];
  for (const [site, outOf] of [["IMDb", 10], ["Rotten Tomatoes", 100], ["Metacritic", 100]] as [WikidataSite, 10 | 100][]) {
    const score = w?.scores[site];
    const url = pages[site];
    if (score && url && score.value >= 0 && score.value <= outOf) scores.push({ site, url, outOf, value: score.value, votes: score.votes, asOf: score.date });
  }
  if (annUrl && ann?.score && ann.votes >= ENOUGH)
    scores.push({ site: "Anime News Network", url: annUrl, outOf: 10, value: Math.round(ann.score * 10) / 10, votes: ann.votes, asOf: null });
  if (dataset?.average && status !== "UPCOMING")
    scores.push({ site: "Anime databases, averaged", url: "https://github.com/manami-project/anime-offline-database", outOf: 10, value: Math.round(dataset.average * 10) / 10, votes: null, asOf: dataset.averageDate });
  const scored = new Set(scores.map((s) => s.site));
  const critics = new Map((ann?.reviews ?? []).filter((r) => r.url.startsWith("https://www.animenewsnetwork.com/")).map((r) => [r.url, r]));
  return {
    annUrl,
    scores,
    links: Object.entries(pages).flatMap(([site, url]) => (url && !scored.has(site) ? [{ site, url }] : [])),
    critics: [...critics.values()].slice(0, 6),
  };
}
export type Opinions = ReturnType<typeof shapeOpinions>;

export const shapeCast = (roles: KitsuRole[]) => roles.map((r) => ({ ...r, image: media(r.image)! }));
