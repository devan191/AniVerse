import { eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getDb, type Database } from "@/db";
import { anime, comment, syncRun, user } from "@/db/schema";
import { getDetails, getTitle, getTitles } from "@/lib/catalog";
import type { DatasetFact } from "../../pipeline/sources/dataset";
import type { KitsuAnime, KitsuExtra } from "../../pipeline/sources/kitsu";
import type { WikidataFact } from "../../pipeline/sources/wikidata";
import { sync, type Job, type Sources } from "../../pipeline/sync";

// The real update against a real, empty PostgreSQL in memory. Only the internet is played.
process.env.LOCAL_DB = "memory";
process.env.EMPTY_CATALOGUE = "1";
delete process.env.DATABASE_URL;

const NOW = Date.parse("2026-12-24T06:00:00Z");

function show(id: number, more: Partial<KitsuAnime> = {}): KitsuAnime {
  const image = { original: `https://media.kitsu.app/anime/${id}/original.jpg` };
  return {
    id, canonicalTitle: `Show ${id}`, titles: { en: `Show ${id}`, en_jp: `Bangumi ${id}`, ja_jp: `番組${id}` }, abbreviatedTitles: [], synopsis: `About ${id}.`,
    subtype: "TV", status: "current", startDate: "2026-10-08", endDate: null, nextRelease: "2026-12-25T00:30:00.000+09:00", tba: null, episodeCount: 12, episodeLength: 24,
    averageRating: "81.4", ratingFrequencies: { 20: "300", 14: "100" }, popularityRank: id, ratingRank: id, userCount: 1000, favoritesCount: 10, ageRating: "PG", ageRatingGuide: null,
    nsfw: false, youtubeVideoId: "abcdefghijk", posterImage: image, coverImage: null, categories: ["action"],
    links: [{ service: "Crunchyroll", url: `http://www.crunchyroll.com/show-${id}`, subs: ["en"], dubs: [] }, { service: "Hulu", url: "https://not-hulu.example/", subs: [], dubs: [] }],
    episodes: [1, 2].map((number) => ({ number, canonicalTitle: `Episode ${number}`, titles: null, synopsis: null, airdate: `2026-10-1${number}`, length: 24, thumbnail: null })), ...more,
  };
}

/** What the outside world says. Tests change it between updates. */
let world: { kitsu: Map<number, KitsuAnime>; open: Map<number, DatasetFact>; extra: Map<number, KitsuExtra>; wiki: Map<string, WikidataFact>; down: Set<string> };
const sources: Sources = {
  fromLists: async () => new Map([...world.kitsu].filter(([, k]) => k.status === "current")),
  byIds: async (ids) => new Map(ids.flatMap((id) => (world.kitsu.has(id) ? [[id, world.kitsu.get(id)!] as const] : []))),
  extras: async (ids) => new Map(ids.flatMap((id) => (world.extra.has(id) ? [[id, world.extra.get(id)!] as const] : []))),
  casts: async (ids) => new Map(ids.map((id) => [id, [{ id: 7, name: "Hero", image: "https://media.kitsu.app/characters/7.jpg", main: true, japanese: { id: 3, name: "Voice" }, english: null }]])),
  dataset: async () => world.open,
  wikidata: async () => { if (world.down.has("wikidata")) throw new Error("503"); return world.wiki; },
  animeNewsNetwork: async () => new Map(),
  look: async () => new Map(),
};
const tags = (...names: string[]): DatasetFact => ({ tags: names, studios: [], producers: [], season: null, average: null, averageDate: "", mal: null, anilist: null, ann: null, related: [] });
const extra = (more: Partial<KitsuExtra> = {}): KitsuExtra => ({ studios: ["bones"], producers: [], related: [], mal: null, anilist: null, ann: null, ...more });

let db: Database;
const run = (job: Job = "daily", now = NOW) => sync(db, job, sources, { now });
const change = (id: number, more: Partial<KitsuAnime>) => world.kitsu.set(id, { ...world.kitsu.get(id)!, ...more });

beforeAll(async () => { db = await getDb(); });
beforeEach(async () => {
  await db.execute(sql`truncate anime, sync_run, "user" cascade`);
  world = { kitsu: new Map(Array.from({ length: 40 }, (_, i) => [i + 1, show(i + 1)])), open: new Map([[1000, tags()]]), extra: new Map([[1, extra()]]), wiki: new Map(), down: new Set() };
  await run();
});

describe("an update", () => {
  it("adds a new anime with everything about it, without anyone's help", async () => {
    world.kitsu.set(99, show(99, { canonicalTitle: "Brand New", titles: { en: "Brand New" }, popularityRank: 99 }));
    world.extra.set(99, extra({ studios: ["studio pierrot"], mal: "555" }));
    const report = await run();
    expect(report).toMatchObject({ added: ["brand-new"], changed: ["brand-new"], removed: [] });
    expect(await getTitle("brand-new")).toMatchObject({ title: "Brand New", status: "ONGOING", score: 8.1, votes: 400, next: "2026-12-25", studio: "Studio Pierrot", genres: ["Action"], services: ["Crunchyroll"] });
    expect(await getDetails("brand-new")).toMatchObject({
      watch: [{ service: "Crunchyroll", url: "https://www.crunchyroll.com/show-99", cost: "subscription", subs: ["en"] }],
      pages: [{ site: "MyAnimeList", url: "https://myanimelist.net/anime/555" }],
      cast: [{ name: "Hero", main: true, ja: "Voice", en: null }],
      episodeList: [{ number: 1, title: "Episode 1" }, { number: 2, title: "Episode 2" }],
    });
  });

  it("keeps timelines linked through later updates of every kind", async () => {
    const part = (id: number | null, title: string) => ({ id, title, released: "2026", type: "SPECIAL" as const, episodes: 1, major: true });
    world.open.set(1, { ...tags(), related: [part(null, "Show Two"), part(3, "Show 3")] });
    await run();
    expect((await getDetails("show-1"))!.related.map((r) => [r.title, r.slug])).toEqual(expect.arrayContaining([["Show Two", null]]));
    // The open dataset now says what "Show Two" stands for.
    world.open.set(1, { ...tags(), related: [part(2, "Show 2"), part(3, "Show 3")] });
    for (const job of ["daily", "airing", "daily", "full"] as const) {
      await run(job);
      expect((await getDetails("show-1"))!.related.map((r) => r.slug).sort(), job).toEqual(["show-2", "show-3"]);
    }
  });

  it("writes nothing when nothing has changed", async () => {
    const before = await db.select({ id: anime.id, at: anime.changedAt }).from(anime).orderBy(anime.id);
    expect(await run()).toMatchObject({ checked: 40, added: [], changed: [] });
    expect(await db.select({ id: anime.id, at: anime.changedAt }).from(anime).orderBy(anime.id)).toEqual(before);
  });

  it("leaves new anime to the daily update, which knows what they are", async () => {
    world.kitsu.set(98, show(98, { averageRating: "60" }));
    world.kitsu.set(99, show(99));
    world.open.set(98, tags("ecchi"));
    expect(await run("airing")).toMatchObject({ added: [], removed: [] });
    expect(await run("daily")).toMatchObject({ added: ["show-99"], removed: [] });
    expect(await run("airing")).toMatchObject({ added: [], changed: [], removed: [] });
  });

  it("refreshes only the anime with a new episode or rating", async () => {
    change(5, { episodes: [...show(5).episodes, { ...show(5).episodes[0]!, number: 3, canonicalTitle: "The third" }], nextRelease: "2027-01-01T00:30:00.000+09:00" });
    change(6, { averageRating: "90" });
    expect((await run("airing")).changed.sort()).toEqual(["show-5", "show-6"]);
    expect((await getDetails("show-5"))!.episodeList.map((e) => e.title)).toEqual(["Episode 1", "Episode 2", "The third"]);
    expect((await getTitle("show-5"))!.next).toBe("2027-01-01");
    expect((await getTitle("show-6"))!.score).toBe(9);
  });

  it("notices the end of a show that has left the list", async () => {
    change(5, { status: "finished", endDate: "2026-12-24", nextRelease: null });
    await run("airing");
    expect(await getTitle("show-5")).toMatchObject({ status: "FINISHED", next: null });
  });

  it("keeps an anime's address when its title changes", async () => {
    change(5, { titles: { en: "A Better Name" }, canonicalTitle: "A Better Name" });
    await run();
    expect((await getTitle("show-5"))!.title).toBe("A Better Name");
  });

  it("puts a new sequel on the timeline of the older parts too", async () => {
    world.kitsu.set(99, show(99, { titles: { en: "Show 5 Season 2" }, startDate: "2026-12-20" }));
    world.extra.set(99, extra({ related: [5] }));
    await run();
    expect((await getDetails("show-5"))!.related).toMatchObject([{ slug: "show-5-season-2", date: "2026-12-20" }]);
    expect((await getDetails("show-5-season-2"))!.related).toMatchObject([{ slug: "show-5", type: "TV" }]);
  });
});

describe("when something goes wrong", () => {
  const score = async () => (await getDetails("show-1"))!.scores;

  it("keeps the last scores of a source that is down, and says so", async () => {
    world.extra.set(1, extra({ mal: "21" }));
    world.wiki.set("21", { imdb: "tt0000001", scores: { IMDb: { value: 8.8, votes: 5000, date: "2026-12-01" } } });
    await run("daily");
    expect(await score()).toMatchObject([{ site: "IMDb", value: 8.8, date: "2026-12-01" }]);
    world.down.add("wikidata");
    change(1, { averageRating: "70" });
    const report = await run("daily");
    expect(report.notes).toEqual(["Wikidata was skipped: 503"]);
    expect((await getTitle("show-1"))!.score).toBe(7);
    expect(await score()).toMatchObject([{ site: "IMDb", value: 8.8 }]);
  });

  it("changes nothing if Kitsu's answer makes no sense", async () => {
    for (const [id, k] of world.kitsu) world.kitsu.set(id, { ...k, ratingFrequencies: {}, averageRating: null });
    await expect(run()).rejects.toThrow("Kitsu's answer looks wrong: 40 anime are without most of their votes");
    expect((await getTitle("show-1"))!.score).toBe(8.1);
    world.kitsu = new Map();
    await expect(run()).rejects.toThrow("Kitsu listed only 0 anime");
    const runs = await db.select({ ok: syncRun.ok }).from(syncRun).orderBy(syncRun.id);
    expect(runs.map((r) => r.ok)).toEqual([true, false, false]);
  });

  it("takes an anime down when Kitsu removes it, but keeps what people wrote", async () => {
    await db.insert(user).values({ id: "asha", name: "Asha", email: "asha@example.test" });
    await db.insert(comment).values({ userId: "asha", anime: "show-5", body: "I liked this." });
    world.kitsu.delete(5);
    expect((await run()).removed).toEqual(["show-5"]);
    expect(await getTitle("show-5")).toBeNull();
    expect((await getTitles(["show-5"])).size).toBe(0);
    expect(await db.select().from(comment).where(eq(comment.anime, "show-5"))).toHaveLength(1);
    world.kitsu.set(5, show(5));
    await run();
    expect(await getTitle("show-5")).not.toBeNull();
  });

  it("never runs twice at once", async () => {
    await db.insert(syncRun).values({ job: "daily" });
    await expect(run()).rejects.toThrow("Another update (daily) is still running");
  });

  it("leaves out adult titles, adverts and links that lead elsewhere", async () => {
    world.kitsu.set(97, show(97, { ageRating: "R18" }));
    world.kitsu.set(98, show(98, { canonicalTitle: "Show 5 PV" }));
    expect((await run()).added).toEqual([]);
    expect((await getTitle("show-5"))!.services).toEqual(["Crunchyroll"]);
  });
});
