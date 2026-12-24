/**
 * Sites divide anime differently. The open dataset therefore holds some of them
 * twice: once as Kitsu lists it, and once more under another name, or as one
 * entry for what Kitsu keeps apart ("Shingeki no Kyojin OAD" is three OVAs).
 * Only the first kind has a page here. This finds what the second kind stands for.
 */
export type Listing = { title: string; synonyms: string[]; type: string; episodes: number; animeSeason: { year?: number | null } };

/** "No. 170+1: More" and "170+1 More" are the same name. */
const key = (name: string) => name.normalize("NFKC").toLowerCase().replace(/\bno\.?\s*(?=\d)/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
const keys = (entry: Listing) => [...new Set([entry.title, ...entry.synonyms].map(key))].filter((name) => name.length > 3);
const HOME = ["OVA", "ONA", "SPECIAL"];
const alike = (a: string, b: string) => a === b || (HOME.includes(a) && HOME.includes(b)) || (["TV", "ONA"].includes(a) && ["TV", "ONA"].includes(b));

export function sameAs<E extends Listing>(listed: E[]) {
  const byName = new Map<string, E[]>();
  for (const entry of listed) for (const name of keys(entry)) byName.set(name, [...(byName.get(name) ?? []), entry]);
  const answers = new Map<E, E[]>();

  function find(entry: E): E[] {
    const year = entry.animeSeason.year;
    if (!year) return [];
    const namesakes = [...new Set(keys(entry).flatMap((name) => byName.get(name) ?? []))].filter((other) => other.animeSeason.year);
    const after = (other: E) => other.animeSeason.year! - year;
    // The same thing: same name, year and length. A length of 0 is not known yet.
    const twins = namesakes.filter((other) => after(other) === 0 && (other.episodes === entry.episodes || (alike(other.type, entry.type) && !(other.episodes && entry.episodes))));
    if (twins.length) return [twins.find((other) => other.type === entry.type) ?? twins[0]!];
    const kin = namesakes.filter((other) => alike(other.type, entry.type));
    // Several in one. Later parts may follow years after the first.
    const parts = kin.filter((other) => other.episodes < entry.episodes && after(other) >= -1 && after(other) <= 6);
    if (parts.some((other) => Math.abs(after(other)) <= 1)) return parts;
    // One out of several.
    const whole = kin.find((other) => other.episodes > entry.episodes && Math.abs(after(other)) <= 1);
    return whole ? [whole] : [];
  }

  return {
    /** What Kitsu lists it as: one anime, several, or none when it has nothing like it. */
    find: (entry: E) => answers.get(entry) ?? (answers.set(entry, find(entry)), answers.get(entry)!),
    /** Whether two that Kitsu does not list are one and the same. */
    same: (a: E, b: E) => a.animeSeason.year === b.animeSeason.year && alike(a.type, b.type) && keys(a).some((name) => keys(b).includes(name)),
  };
}
