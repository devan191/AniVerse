import { existsSync } from "node:fs";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb, type Database } from "@/db";
import { animeCard } from "@/db/schema";
import {
  browse, getByGenre, getDetails, getFeatured, getGenres, getOnAir, getPopular, getServices, getSimilar, getSlugs, getTitle, getTitles, getTopRated,
  getUpcoming, PAGE_SIZE, search,
} from "@/lib/catalog";
import { getFilms } from "@/lib/films";

// The catalogue that comes with the code, in a real PostgreSQL that lives in memory.
process.env.LOCAL_DB = "memory";
delete process.env.DATABASE_URL;

let db: Database;
beforeAll(async () => { db = await getDb(); });
/** Rows that break a rule. */
const broken = async (query: ReturnType<typeof sql>) => (await db.execute(query) as unknown as { rows: unknown[] }).rows;

describe("search", () => {
  it("finds a title in English, romaji and Japanese", async () => {
    for (const query of ["spirited away", "sen to chihiro", "千と千尋"]) expect((await search(query))[0]?.slug).toBe("spirited-away");
  });
  it("puts an exact match first and ignores case and accents", async () => {
    expect((await search("MONSTER"))[0]?.title).toBe("Monster");
    expect((await search("deja vu")).length).toBeGreaterThan(0);
  });
  it("finds a name without its colons, dashes and slashes", async () => {
    for (const [query, slug] of [["hero academia more", "my-hero-academia-more"], ["fate stay night", "fate-stay-night"], ["rezero", "re-zero"], ["k on", "k-on"]] as const)
      expect((await search(query)).some((found) => found.slug.startsWith(slug)), query).toBe(true);
  });
  it("marks films that play here", async () => {
    expect((await search("wing it"))[0]).toMatchObject({ slug: "wing-it", playable: true });
  });
  it("returns nothing for blank or unknown text, and takes symbols as they are", async () => {
    for (const query of ["  ", "zzzzqqq", "%%", "_____", "'; drop table anime; --"]) expect(await search(query), query).toEqual([]);
  });
});

describe("browse", () => {
  it("applies every filter together", async () => {
    const { titles, total } = await browse({ genre: "Mecha", decade: 1990, service: "any" });
    expect(total).toBeGreaterThan(0);
    for (const t of titles) {
      expect(t.genres).toContain("Mecha");
      expect(t.year).toBeGreaterThanOrEqual(1990);
      expect(t.year).toBeLessThan(2000);
      expect(t.services.length).toBeGreaterThan(0);
    }
  });
  it("keeps out-of-range pages inside the list", async () => {
    const last = await browse({ page: 9999 });
    expect(last.page).toBe(last.pages);
    expect(last.titles.length).toBeGreaterThan(0);
    expect((await browse({})).titles).toHaveLength(PAGE_SIZE);
  });
  it("shows every title once, whatever the order", async () => {
    for (const sort of ["popular", "score", "newest"] as const) {
      const pages = await Promise.all([1, 2, 3].map((page) => browse({ sort, page })));
      const slugs = pages.flatMap((p) => p.titles.map((t) => t.slug));
      expect(new Set(slugs).size, sort).toBe(slugs.length);
    }
  });
  it("offers only genres and services that lead somewhere", async () => {
    expect((await getGenres()).length).toBeGreaterThan(10);
    for (const { name, count } of await getGenres()) expect((await browse({ genre: name })).total, name).toBe(count);
    for (const { name, count } of await getServices()) expect((await browse({ service: name })).total, name).toBe(count);
  });
});

describe("shelves", () => {
  it("show a series once, best first", async () => {
    const top = await getTopRated(10);
    expect(top).toHaveLength(10);
    expect(top.map((t) => t.score)).toEqual(top.map((t) => t.score).sort((a, b) => b! - a!));
    const popular = (await getPopular(40)).map((t) => t.title);
    expect(popular.filter((title) => title.startsWith("Attack on Titan"))).toHaveLength(1);
  });
  it("leave out what another shelf has", async () => {
    const [first] = await getByGenre("Action", 1);
    expect((await getByGenre("Action", 14, [first!.slug])).map((t) => t.slug)).not.toContain(first!.slug);
  });
  it("fill the calendar", async () => {
    const onAir = await getOnAir();
    expect(onAir.length).toBeGreaterThan(20);
    for (const { date } of onAir) expect(date).toMatch(/^\d{4}-\d\d-\d\d$/);
    const starts = (await getUpcoming()).map((t) => t.start!);
    expect(starts).toEqual([...starts].sort());
  });
  it("open with a full carousel of different shows, each with sharp art and a trailer", async () => {
    const slides = await getFeatured();
    expect(slides).toHaveLength(8);
    expect(new Set(slides.map((s) => s.slug)).size).toBe(8);
    for (const s of slides) {
      expect(s.cover && s.trailer && s.blurb, s.slug).toBeTruthy();
      expect(s.wide).toBeGreaterThanOrEqual(0);
      expect(s.wide).toBeLessThanOrEqual(100);
    }
  });
});

describe("one anime", () => {
  it("has everything its page needs", async () => {
    const details = (await getDetails("death-note"))!;
    expect(details.studios).toEqual(["Madhouse"]);
    expect(details.episodeList).toHaveLength(37);
    expect(details.episodeList[0]).toMatchObject({ number: 1, date: "2006-10-04" });
    expect(details.cast.find((c) => c.name === "L Lawliet")).toMatchObject({ main: true, ja: "Kappei Yamaguchi" });
    expect(details.scores.map((s) => s.site)).toEqual(expect.arrayContaining(["IMDb", "Anime News Network"]));
    expect(details.voteCounts).toHaveLength(10);
  });
  it("lists its related titles by date, with artwork for those we have", async () => {
    const { related } = (await getDetails("attack-on-titan-season-2"))!;
    const dates = related.map((r) => r.date ?? "9999");
    expect(dates).toEqual([...dates].sort());
    expect(related.find((r) => r.slug === "attack-on-titan")?.poster).toHaveLength(3);
    expect(new Set(related.map((r) => r.slug ?? r.title)).size).toBe(related.length);
  });
  it("suggests others that are not its own sequels", async () => {
    const family = new Set(["steins-gate", ...(await getDetails("steins-gate"))!.related.map((r) => r.slug)]);
    const similar = await getSimilar("steins-gate", 6);
    expect(similar).toHaveLength(6);
    for (const t of similar) expect(family.has(t.slug)).toBe(false);
  });
  it("is nothing for an address we do not know", async () => {
    expect(await getTitle("no-such-anime")).toBeNull();
    expect(await getDetails("no-such-anime")).toBeNull();
    expect([...(await getTitles(["monster", "no-such-anime"])).keys()]).toEqual(["monster"]);
  });
});

describe("the data we ship", () => {
  it("has one page per address", async () => {
    const slugs = [...(await getSlugs()), ...getFilms().map((f) => f.slug)];
    expect(slugs.length).toBeGreaterThan(3000);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
  it("only links over https", async () => {
    for (const table of ["watch_link", "outside_score", "outside_link", "critic"])
      expect(await broken(sql`select * from ${sql.identifier(table)} where url !~ '^https://[a-z0-9.-]+/' limit 5`), table).toEqual([]);
  });
  it("links to Anime News Network wherever its data is shown, as it asks", async () => {
    expect(await broken(sql`select slug from anime a where ann_url is null and (exists (select from critic where anime_id = a.id) or exists (select from outside_score where anime_id = a.id and site = 'Anime News Network'))`)).toEqual([]);
  });
  it("keeps only lasting picture addresses", async () => {
    expect(await broken(sql`select slug from anime where exists (select from unnest(poster || coalesce(cover, '{}')) p where p !~ '^[\\w/.-]+$') limit 5`)).toEqual([]);
  });
  it("includes the titles people will look for first", async () => {
    const famous = ["Monster", "Akira", "Perfect Blue", "Cowboy Bebop", "Death Note", "One Piece", "Naruto", "Ghost in the Shell", "Neon Genesis Evangelion", "Hunter x Hunter", "Your Name", "Steins;Gate"];
    for (const name of famous) expect((await search(name)).some((r) => r.title.toLowerCase().startsWith(name.toLowerCase())), name).toBe(true);
  });
  it("counts in the cards what the tables hold", async () => {
    const [row] = await db.select({ n: sql<number>`count(*)::int`, colors: sql<number>`count(hue)::int` }).from(animeCard);
    expect(row!.colors / row!.n).toBeGreaterThan(0.98);
  });
  it("gives every film a licence, a credit and all of its picture files", () => {
    for (const film of getFilms()) {
      expect(film.licence.url).toMatch(/^https:/);
      expect(film.credit).not.toBe("");
      expect(film.sources.length).toBeGreaterThan(0);
      for (const image of film.stills)
        for (const width of image.widths)
          for (const format of ["avif", "webp"]) expect(existsSync(`public${image.base}-${width}.${format}`)).toBe(true);
    }
  });
});
