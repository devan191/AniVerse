import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnimePage } from "@/components/anime-page";
import { FilmPage } from "@/components/film-page";
import { getSlugs, getTitle } from "@/lib/catalog";
import { getFilm, getFilms } from "@/lib/films";
import { typeName } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

/** Build the pages people open most. The rest are made on first visit, then cached. */
/**
 * Pages made ahead of the first visit. "next dev" asks for this list from a second process, which may not open the
 * built-in database, and makes no pages ahead anyway.
 */
export async function generateStaticParams() {
  const popular = process.env.NODE_ENV === "development" ? [] : await getSlugs(120);
  return [...getFilms().map((film) => film.slug), ...popular].map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/title/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const film = getFilm(slug);
  if (film) {
    const image = film.stills[0]!;
    const width = image.widths.find((w) => w >= 640) ?? image.widths.at(-1)!;
    return {
      title: `Watch ${film.title} (${film.year}) free`,
      description: film.synopsis,
      alternates: { canonical: `/title/${slug}` },
      openGraph: { images: [{ url: `${image.base}-${width}.webp`, width, height: Math.round((width * image.height) / image.width) }] },
    };
  }
  const title = await getTitle(slug);
  if (!title) return {};
  return {
    title: title.year ? `${title.title} (${title.year})` : title.title,
    description: title.blurb || `${typeName(title.type)}. Ratings, reviews, episodes and where to watch.`,
    openGraph: { images: [{ url: mediaUrl(title.cover?.[0] ?? title.poster[2]) }] },
    alternates: { canonical: `/title/${slug}` },
  };
}

export default async function TitlePage({ params }: PageProps<"/title/[slug]">) {
  const { slug } = await params;
  const film = getFilm(slug);
  if (film) return <FilmPage film={film} />;
  const title = await getTitle(slug);
  if (!title) notFound();
  return <AnimePage title={title} />;
}
