import type { MetadataRoute } from "next";
import { getSlugs } from "@/lib/catalog";
import { getFilms } from "@/lib/films";
import { SITE_URL } from "@/lib/site";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/browse", "/calendar", "/credits", "/rules", "/privacy"];
  const titles = [...getFilms().map((film) => film.slug), ...(await getSlugs())].map((slug) => `/title/${slug}`);
  return [...pages, ...titles].map((path) => ({ url: `${SITE_URL}${path}` }));
}
