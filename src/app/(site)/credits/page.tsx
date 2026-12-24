import type { Metadata } from "next";
import Link from "next/link";
import { getFilms } from "@/lib/films";

export const metadata: Metadata = { title: "Credits and licences" };

export default function Credits() {
  return (
    <div className="page pt-10">
      <h1 className="title-type text-[clamp(2.2rem,5vw,4rem)]">Credits and licences</h1>
      <h2 className="mt-14 heading">Films</h2>
      <p className="mt-2 max-w-prose text-soft">We resized stills and made short previews from these films. Nothing else was changed.</p>
      <ul className="mt-5 border-t border-line">
        {getFilms().map((film) => (
          <li key={film.slug} className="grid gap-x-8 gap-y-1 border-b border-line py-4 md:grid-cols-[2fr_3fr_auto_auto]">
            <Link href={`/title/${film.slug}`} prefetch={false} className="font-bold hover:text-tint">{film.title}, {film.year}</Link>
            <span>{film.credit}</span>
            <a href={film.licence.url} className="underline underline-offset-3 hover:text-tint">{film.licence.name}</a>
            <a href={film.sourceUrl} className="underline underline-offset-3 hover:text-tint">Source</a>
          </li>
        ))}
      </ul>
      <h2 className="mt-14 heading">Catalogue</h2>
      <p className="mt-2 max-w-prose">
        Synopses, dates, scores, episodes, cast, trailers and streaming links come from <a className="underline underline-offset-3 hover:text-tint" href="https://kitsu.app">Kitsu</a> and its members.
        Studios, genres and relations come from the <a className="underline underline-offset-3 hover:text-tint" href="https://github.com/manami-project/anime-offline-database">anime-offline-database</a>,
        shared under the <a className="underline underline-offset-3 hover:text-tint" href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database Licence</a>. Our adapted copy of that data is shared under the same licence.
        Scores and critics&apos; reviews from <a className="underline underline-offset-3 hover:text-tint" href="https://www.animenewsnetwork.com/">Anime News Network</a> come from its Encyclopedia.
        IMDb, Rotten Tomatoes and Metacritic scores are the ones recorded in Wikidata, with the month they were noted.
        More titles and links come from <a className="underline underline-offset-3 hover:text-tint" href="https://www.wikidata.org/">Wikidata</a>, which is public domain.
      </p>
      <h2 className="mt-14 heading">Artwork</h2>
      <p className="mt-2 max-w-prose">
        Posters, banners, stills and character art belong to their studios and publishers. They are shown to identify each title, and load from Kitsu.
        AniVerse is a personal project. It is not connected to any studio or streaming service.
      </p>
      <h2 className="mt-14 heading">Lettering</h2>
      <p className="mt-2 max-w-prose">
        Zen Kaku Gothic New and Dela Gothic One, both under the <a className="underline underline-offset-3 hover:text-tint" href="https://openfontlicense.org/">Open Font Licence</a>.
      </p>
    </div>
  );
}
