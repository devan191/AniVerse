import { expect, it } from "vitest";
import { sameAs, type Listing } from "../../pipeline/sources/same";

const entry = (title: string, year: number, type: string, episodes: number, ...synonyms: string[]): Listing => ({ title, synonyms, type, episodes, animeSeason: { year } });
const more = entry("Boku no Hero Academia No. 170+1: More", 2026, "SPECIAL", 1, "My Hero Academia: More");
const ova = entry("Shingeki no Kyojin OVA", 2013, "OVA", 3);
const lostGirls = entry("Shingeki no Kyojin: Lost Girls", 2017, "OVA", 3);
const first = entry("Shingeki no Kyojin Movie 1: Guren no Yumiya", 2014, "MOVIE", 1, "Attack on Titan: Crimson Bow and Arrow");
const second = entry("Shingeki no Kyojin Movie 2: Jiyuu no Tsubasa", 2015, "MOVIE", 1, "Attack on Titan: Wings of Freedom");
const special = entry("Gundam 00 Special Edition", 2009, "OVA", 3, "Gundam 00 Special Edition II");
const kaguya = entry("Kaguya-hime (1961)", 1961, "MOVIE", 1, "Kaguya-hime");
const show = entry("Psycho-Pass", 2012, "TV", 22);
const coming = entry("Bleach: Kashin-tan", 2026, "TV", 12, "Bleach: The Calamity");
const { find, same } = sameAs([more, ova, lostGirls, first, second, special, kaguya, show, coming]);

it("recognises an anime under another name", () => {
  expect(find(entry("Boku no Hero Academia: More", 2026, "SPECIAL", 1, "My Hero Academia: More"))).toEqual([more]);
  expect(find(entry("My Hero Academia 170+1: More", 2026, "SPECIAL", 1, "Boku no Hero Academia 170+1: More"))).toEqual([more]);
});
it("splits a bundle into the anime in it", () => {
  expect(find(entry("Shingeki no Kyojin OAD", 2013, "OVA", 8, "Shingeki no Kyojin OVA", "Shingeki no Kyojin: Lost Girls"))).toEqual([ova, lostGirls]);
  expect(find(entry("Gekijouban Shingeki no Kyojin", 2014, "MOVIE", 2, "Attack on Titan: Crimson Bow and Arrow", "Attack on Titan: Wings of Freedom"))).toEqual([first, second]);
});
it("finds the whole that a part belongs to, and one whose length is not known yet", () => {
  expect(find(entry("Gundam 00 Special Edition II", 2009, "OVA", 1))).toEqual([special]);
  expect(find(entry("Bleach: The Calamity", 2026, "TV", 0))).toEqual([coming]);
});
it("keeps apart what only shares a name", () => {
  expect(find(entry("Kaguya-hime", 1942, "MOVIE", 1))).toEqual([]);
  expect(find(entry("Psycho-Pass", 2014, "MOVIE", 1))).toEqual([]);
  expect(find(entry("Something else", 2014, "MOVIE", 1))).toEqual([]);
});
it("sees when two that Kitsu does not list are one", () => {
  const one = entry("Anpanman: Christmas", 2016, "SPECIAL", 1);
  expect(same(one, entry("Anpanman Christmas!", 2016, "SPECIAL", 1))).toBe(true);
  expect(same(one, entry("Anpanman: Christmas", 2020, "SPECIAL", 1))).toBe(false);
});
