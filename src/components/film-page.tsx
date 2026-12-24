import { getFilms } from "@/lib/films";
import { minutes } from "@/lib/format";
import type { Film } from "@/lib/types";
import { FilmShelf } from "./film-shelf";
import { PlayLink } from "./play-link";
import { Still } from "./still";

export function FilmPage({ film }: { film: Film }) {
  const [lead, ...rest] = film.stills;
  const early = film.year <= 1950;
  // Old prints are small, so show them at a size that keeps them sharp.
  const small = lead!.width < 600;
  const more = getFilms().filter((f) => f !== film && f.year <= 1950 === early);
  return (
    <article className="relative isolate">
      <div className={small ? "page grid items-start gap-x-14 pt-8 lg:grid-cols-[minmax(0,32rem)_1fr]" : ""}>
        <div className={small ? "" : "-mt-18 max-h-[min(48svh,26rem)] overflow-hidden"}>
          <Still image={lead!} alt={`A scene from ${film.title}`} sizes={small ? "(min-width: 1024px) 512px, 92vw" : "100vw"} priority className={small ? "h-auto w-full" : "max-h-[min(48svh,26rem)] w-full object-cover"} />
        </div>
        <div className={small ? "pt-8 lg:pt-0" : "page grid gap-x-16 gap-y-8 pt-8 lg:grid-cols-[7fr_5fr]"}>
          <div>
            <h1 className="title-type text-[clamp(1.8rem,3.7vw,3.2rem)]">{film.title}</h1>
            {film.native && <p lang="ja" className="mt-3 text-2xl font-black">{film.native}</p>}
            <div className="mt-7"><PlayLink slug={film.slug}>{`Play, ${minutes(film.duration)}`}</PlayLink></div>
          </div>
          <div className={small ? "mt-8" : ""}>
            <p className="max-w-prose text-lg">{film.synopsis}</p>
            <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
              <dt className="text-soft">Year</dt><dd>{film.year}</dd>
              <dt className="text-soft">Made by</dt><dd>{film.maker}</dd>
              <dt className="text-soft">Sound</dt><dd>{film.sound}</dd>
              <dt className="text-soft">Licence</dt>
              <dd><a href={film.licence.url} className="underline underline-offset-3 hover:text-tint">{film.licence.name}</a></dd>
              <dt className="text-soft">Source</dt>
              <dd><a href={film.sourceUrl} className="underline underline-offset-3 hover:text-tint">Wikimedia Commons</a></dd>
            </dl>
          </div>
        </div>
      </div>

      <section aria-label={`Stills from ${film.title}`} className="page pt-16">
        <ul className="grid gap-4 sm:grid-cols-3">
          {rest.map((image) => (
            <li key={image.base}><Still image={image} alt="" sizes="(min-width: 640px) 31vw, 92vw" className="h-auto w-full" /></li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-soft">{film.credit}. Stills taken from the film.</p>
      </section>

      <div className="offscreen pt-20"><FilmShelf id="more" title="Watch next" films={more} /></div>
    </article>
  );
}
