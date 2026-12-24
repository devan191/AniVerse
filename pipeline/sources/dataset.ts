/**
 * anime-offline-database (ODbL 1.0): studios, tags, an averaged score, what is
 * related, and each anime's address on other sites. It comes out every few
 * months, so for anything newer sync.ts asks Kitsu for the same facts.
 */
import { zstdDecompressSync } from "node:zlib";
import type { AnimeSeason, AnimeType } from "../../src/lib/types.ts";
import { get } from "./request.ts";
import { sameAs } from "./same.ts";

const ADDRESS = "https://github.com/manami-project/anime-offline-database/releases/download/latest/anime-offline-database-minified.json.zst";

type Entry = {
  sources: string[];
  title: string;
  synonyms: string[];
  type: AnimeType;
  episodes: number;
  animeSeason: { season: AnimeSeason | "UNDEFINED"; year?: number };
  duration?: { value: number };
  score?: { arithmeticMean: number };
  studios: string[];
  producers: string[];
  tags: string[];
  relatedAnime: string[];
};

export type OtherAnime = { id: number | null; title: string; released: string | null; type: AnimeType; episodes: number | null; /** Long enough to be worth its own line. */ major: boolean };
export type DatasetFact = {
  tags: string[];
  studios: string[];
  producers: string[];
  season: AnimeSeason | null;
  average: number | null;
  averageDate: string;
  mal: string | null;
  anilist: string | null;
  ann: string | null;
  related: OtherAnime[];
};

/** Seconds. */
const LONG = 1200;
const NOT_A_SHOW = /\b(CMs?|PVs?|promo|commercials?|recaps?|soushuuhen)\b/i;
export const isAdvert = (title: string) => NOT_A_SHOW.test(title);

const idOn = (entry: Entry, host: string) => entry.sources.find((url) => url.includes(host))?.match(/(\d+)$/)?.[1] ?? null;
const kitsuId = (entry: Entry) => Number(idOn(entry, "//kitsu.app/")) || null;

export async function dataset(): Promise<Map<number, DatasetFact>> {
  const file = Buffer.from(await (await get(ADDRESS)).arrayBuffer());
  const { data, lastUpdate } = JSON.parse(zstdDecompressSync(file).toString()) as { data: Entry[]; lastUpdate: string };
  if (data.length < 30_000) throw new Error(`The open dataset has only ${data.length} entries`);
  const bySource = new Map(data.flatMap((entry) => entry.sources.map((url) => [url, entry] as const)));
  // Only full-length ones: a short extra often carries the name of the anime it belongs to.
  const kitsus = sameAs(data.filter((entry) => kitsuId(entry) && (entry.duration?.value ?? LONG) >= LONG && !isAdvert(entry.title)));
  const facts = new Map<number, DatasetFact>();
  for (const entry of data) {
    const id = kitsuId(entry);
    if (!id) continue;
    const others = new Set<Entry>();
    const strangers: Entry[] = [];
    for (const other of new Set(entry.relatedAnime.flatMap((url) => bySource.get(url) ?? []))) {
      const listed = kitsuId(other) ? [other] : kitsus.find(other);
      for (const one of listed) others.add(one);
      if (!listed.length && !strangers.some((one) => kitsus.same(one, other))) strangers.push(other);
    }
    for (const other of strangers) others.add(other);
    others.delete(entry);
    facts.set(id, {
      tags: entry.tags,
      studios: entry.studios.slice(0, 3),
      producers: entry.producers.slice(0, 6),
      season: entry.animeSeason.season === "UNDEFINED" ? null : entry.animeSeason.season,
      average: entry.score?.arithmeticMean ?? null,
      averageDate: lastUpdate,
      mal: idOn(entry, "myanimelist.net"),
      anilist: idOn(entry, "anilist.co"),
      ann: idOn(entry, "animenewsnetwork.com"),
      related: [...others].map((other) => ({
        id: kitsuId(other),
        title: other.title,
        released: other.animeSeason.year ? String(other.animeSeason.year) : null,
        type: other.type,
        episodes: other.episodes || null,
        // Leaves out music videos, adverts and entries whose name is not settled.
        major: (other.duration?.value ?? 0) >= LONG && !/\?\?|●/.test(other.title) && !isAdvert(other.title),
      })),
    });
  }
  return facts;
}
