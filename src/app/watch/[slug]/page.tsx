import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { preconnect } from "react-dom";
import { Player } from "@/components/player";
import { Still } from "@/components/still";
import { getFilm, getFilms } from "@/lib/films";

export const dynamicParams = false;
export const generateStaticParams = () => getFilms().map(({ slug }) => ({ slug }));
export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

export async function generateMetadata({ params }: PageProps<"/watch/[slug]">): Promise<Metadata> {
  const film = getFilm((await params).slug);
  return film ? { title: `Playing ${film.title}`, alternates: { canonical: `/title/${film.slug}` } } : {};
}

export default async function Watch({ params }: PageProps<"/watch/[slug]">) {
  const film = getFilm((await params).slug);
  if (!film) notFound();
  // Open the connection to the video host early, on this page only.
  const host = URL.parse(film.sources[0]?.src ?? "")?.origin;
  if (host) preconnect(host);
  const { slug, title, sources, frames, duration } = film;
  return (
    <main>
      <h1 className="sr-only">Playing {title}</h1>
      <Player
        film={{ slug, title, sources, frames, duration }}
        still={<Still image={film.stills[0]!} alt="" sizes="100vw" priority className="col-start-1 row-start-1 size-full object-contain opacity-40" />}
      />
    </main>
  );
}
