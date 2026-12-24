/**
 * Wikidata (CC0): titles in English and Japanese, streaming links, and the
 * IMDb, Rotten Tomatoes and Metacritic scores people have recorded there.
 * IMDb's own files may not be republished in an online database.
 */
import { get } from "./request.ts";

const SITES = { Q105584: "Rotten Tomatoes", Q150248: "Metacritic", Q37312: "IMDb" } as const;
const TOMATOMETER = "Q108403393";

export type WikidataSite = (typeof SITES)[keyof typeof SITES];
export type WikidataFact = {
  english?: string;
  native?: string;
  crunchyroll?: string;
  netflix?: string;
  imdb?: string;
  rotten?: string;
  metacritic?: string;
  letterboxd?: string;
  scores: Partial<Record<WikidataSite, { value: number; votes: number | null; date: string }>>;
};

async function query<K extends string>(text: string): Promise<Partial<Record<K, string>>[]> {
  const response = await get(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(text)}`);
  const { results } = (await response.json()) as { results: { bindings: Record<K, { value: string }>[] } };
  return results.bindings.map((row) => Object.fromEntries(Object.entries<{ value: string }>(row).map(([k, v]) => [k, v.value.replace(/^.*\/entity\//, "")])) as Partial<Record<K, string>>);
}

/** Everything Wikidata knows, by MyAnimeList number. */
export async function wikidata(): Promise<Map<string, WikidataFact>> {
  const names = await query<"mal" | "english" | "native" | "crunchyroll" | "netflix">(`SELECT ?mal (MIN(?en) AS ?english) (MIN(?ja) AS ?native) (MIN(?cr) AS ?crunchyroll) (MIN(?nf) AS ?netflix) WHERE {
    ?item wdt:P4086 ?mal.
    OPTIONAL { ?item wdt:P11330 ?cr. } OPTIONAL { ?item wdt:P1874 ?nf. }
    OPTIONAL { ?item rdfs:label ?en. FILTER(LANG(?en) = "en") } OPTIONAL { ?item rdfs:label ?ja. FILTER(LANG(?ja) = "ja") }
  } GROUP BY ?mal`);
  const pages = await query<"mal" | "imdb" | "rotten" | "metacritic" | "letterboxd">(`SELECT ?mal (MIN(?i) AS ?imdb) (MIN(?r) AS ?rotten) (MIN(?m) AS ?metacritic) (MIN(?l) AS ?letterboxd) WHERE {
    ?item wdt:P4086 ?mal.
    OPTIONAL { ?item wdt:P345 ?i. } OPTIONAL { ?item wdt:P1258 ?r. } OPTIONAL { ?item wdt:P1712 ?m. } OPTIONAL { ?item wdt:P6127 ?l. }
  } GROUP BY ?mal`);
  const scores = await query<"mal" | "by" | "score" | "date" | "votes" | "method">(`SELECT ?mal ?by ?score ?date ?votes ?method WHERE {
    ?item wdt:P4086 ?mal; p:P444 ?s.
    ?s ps:P444 ?score; pq:P447 ?by.
    FILTER(?by IN (${Object.keys(SITES).map((id) => `wd:${id}`).join(", ")}))
    OPTIONAL { ?s pq:P585 ?date. } OPTIONAL { ?s pq:P7887 ?votes. } OPTIONAL { ?s pq:P459 ?method. }
  }`);
  if (names.length < 3000 || pages.length < 3000) throw new Error(`Wikidata sent only ${names.length} names and ${pages.length} pages`);

  const facts = new Map<string, WikidataFact>();
  const fact = (mal: string) => facts.get(mal) ?? facts.set(mal, { scores: {} }).get(mal)!;
  for (const { mal, english, native, crunchyroll, netflix } of names)
    Object.assign(fact(mal!), {
      // "Frieren, season 1" is just Frieren; later seasons read "Frieren Season 2".
      english: english?.replace(/, season 1$/i, "").replace(/, season (\d+)$/i, " Season $1"),
      native: native?.replace(/\s*第1期$/, ""),
      crunchyroll,
      netflix,
    });
  for (const { mal, ...page } of pages) Object.assign(fact(mal!), page);
  for (const { mal, by, score, date, votes, method } of scores) {
    const site = SITES[by as keyof typeof SITES];
    const [, value, scale] = /^([\d.]+)(%|\/10|\/100)$/.exec(score!.replace(/\s/g, "")) ?? [];
    // Rotten Tomatoes also has an average out of ten. The percentage is the one people know.
    const wanted = site === "Rotten Tomatoes" ? scale === "%" && (!method || method === TOMATOMETER) : site === "Metacritic" ? scale === "/100" : scale === "/10";
    // Without a date nobody can tell how old a score is.
    if (!wanted || !date) continue;
    const known = fact(mal!).scores;
    // Two scores of one day are put in a fixed order, so runs agree with each other.
    const day = date.slice(0, 10);
    const old = known[site];
    if (!old || old.date < day || (old.date === day && (Number(votes) || 0) > (old.votes ?? 0))) known[site] = { value: Number(value), votes: Number(votes) || null, date: day };
  }
  return facts;
}
