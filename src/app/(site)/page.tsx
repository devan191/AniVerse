import Link from "next/link";
import { FilmShelf } from "@/components/film-shelf";
import { Hero } from "@/components/hero";
import { MainPictureFirst } from "@/components/main-picture-first";
import { Shelf } from "@/components/shelf";
import { Spotlight } from "@/components/spotlight";
import { TitleCard } from "@/components/title-card";
import { LatestReviews } from "@/components/latest-reviews";
import {
  getByGenre, getFeatured, getGenres, getMovies, getOnAir, getRecentHits, getTopRated, getTrailers, getUpcoming,
} from "@/lib/catalog";
import { getFilms } from "@/lib/films";
import type { Anime, Genre } from "@/lib/types";

// "Coming soon" and "this season" depend on today's date.
export const revalidate = 3600;

const cards = (titles: Anime[], ranked = false) =>
  titles.map((title, i) => <li key={title.slug}><TitleCard title={title} rank={ranked ? i + 1 : undefined} /></li>);
const genre = (name: Genre) => ({ href: `/browse?genre=${encodeURIComponent(name)}`, label: "See all" });

export default async function Home() {
  const [slides, top, recent, onAir, trailers, upcoming, movies, genres] = await Promise.all([
    getFeatured(), getTopRated(10), getRecentHits(14), getOnAir(), getTrailers(10), getUpcoming(), getMovies(14), getGenres(),
  ]);
  const slugs = (titles: Anime[]) => titles.map((t) => t.slug);
  const action = await getByGenre("Action", 14, slugs(top));
  const used = slugs([...top, ...action]);
  const [romance, mind] = await Promise.all([getByGenre("Romance", 14, used), getByGenre("Psychological", 14, used)]);
  return (
    <Hero slides={slides}>
      <MainPictureFirst />
      <div className="grid grid-cols-1 gap-12 pt-4 pb-10">
        <Shelf id="recent" title="Everyone is watching" more={{ href: "/browse?sort=newest", label: "Newest first" }}>{cards(recent)}</Shelf>
        <Shelf id="top" title="Top 10 of all time" note="The highest scores with at least 3,000 ratings" more={{ href: "/browse?sort=score", label: "Full ranking" }}>{cards(top, true)}</Shelf>
        <Shelf id="season" title="On air now" more={{ href: "/calendar", label: "Open calendar" }}>{cards(onAir.slice(0, 14).map(({ title }) => title))}</Shelf>
        <div className="offscreen"><Spotlight titles={trailers} /></div>
        <div className="offscreen"><Shelf id="action" title="Fights worth staying up for" more={genre("Action")}>{cards(action)}</Shelf></div>
        <LatestReviews />
        <div className="offscreen"><Shelf id="soon" title="Coming soon" more={{ href: "/calendar", label: "Open calendar" }}>{cards(upcoming.slice(0, 14))}</Shelf></div>
        <div className="offscreen"><Shelf id="movies" title="Films for one evening" more={{ href: "/browse?type=MOVIE", label: "All films" }}>{cards(movies)}</Shelf></div>
        <div className="offscreen"><Shelf id="romance" title="Slow burns and first loves" more={genre("Romance")}>{cards(romance)}</Shelf></div>
        <div className="offscreen"><Shelf id="mind" title="Stories that mess with your head" more={genre("Psychological")}>{cards(mind)}</Shelf></div>
        <div className="offscreen"><FilmShelf films={getFilms()} /></div>
        <section aria-labelledby="genres" className="page offscreen">
          <h2 id="genres" className="heading mb-5">Pick a mood</h2>
          <ul className="flex flex-wrap gap-2.5">
            {genres.map(({ name }) => (
              <li key={name}><Link href={`/browse?genre=${encodeURIComponent(name)}`} prefetch={false} className="button button-quiet text-lg">{name}</Link></li>
            ))}
          </ul>
        </section>
      </div>
    </Hero>
  );
}
