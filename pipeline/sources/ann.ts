/**
 * Anime News Network's API: its readers' scores and its critics' reviews. Free
 * to use as long as every page that shows them links to their entry.
 */
import { batches, get } from "./request.ts";

export type AnnFact = { score: number | null; votes: number; reviews: { title: string; url: string }[] };

const plain = (xml: string) =>
  xml.replace(/&(amp|lt|gt|quot|apos|#0?39);/g, (_, name: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"' })[name] ?? "'").trim();

export function readAnn(xml: string) {
  const facts = new Map<string, AnnFact>();
  for (const [, id, body] of xml.matchAll(/<anime id="(\d+)"[^>]*>([\s\S]*?)<\/anime>/g)) {
    const [, votes, score] = /<ratings nb_votes="(\d+)" weighted_score="([\d.]+)"/.exec(body!) ?? [];
    facts.set(id!, {
      score: score ? Number(score) : null,
      votes: Number(votes) || 0,
      reviews: [...body!.matchAll(/<review href="([^"]+)">([^<]*)<\/review>/g)].map(([, url, title]) => ({ title: plain(title!), url: plain(url!) })),
    });
  }
  return facts;
}

/** They allow fifty titles a request and one request a second. A full request takes them about a minute, so we ask for fewer. */
export async function animeNewsNetwork(ids: string[]) {
  const facts = new Map<string, AnnFact>();
  for (const group of batches(ids, 25)) {
    const started = Date.now();
    const xml = await (await get(`https://cdn.animenewsnetwork.com/encyclopedia/api.xml?anime=${group.join("/")}`, {}, 90_000)).text();
    for (const [id, fact] of readAnn(xml)) facts.set(id, fact);
    await new Promise((done) => setTimeout(done, Math.max(0, 1100 - (Date.now() - started))));
  }
  return facts;
}
