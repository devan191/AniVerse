import { minutes } from "@/lib/format";
import type { Film } from "@/lib/types";
import { Shelf } from "./shelf";
import { Still } from "./still";
import { WatchedBar } from "./watched-bar";

export function FilmShelf({ films, title = "Free to play right here", id = "films" }: { films: Film[]; title?: string; id?: string }) {
  return (
    <Shelf id={id} title={title} note="Released by their makers under open licences" column="clamp(14rem, 22vw, 21rem)">
      {films.map((film) => (
        <li key={film.slug}>
          <a href={`/title/${film.slug}`} className="group block">
            <span className="relative block aspect-video overflow-hidden rounded-xl bg-panel">
              <Still image={film.stills[0]!} alt="" sizes="(min-width: 1300px) 336px, (min-width: 1000px) 22vw, 224px" className="size-full object-cover transition-[scale] duration-500 group-hover:scale-105" />
              <WatchedBar slug={film.slug} />
            </span>
            <span className="mt-2.5 flex justify-between gap-3">
              <span className="font-bold">{film.title}</span>
              <span className="whitespace-nowrap text-soft">{minutes(film.duration)}</span>
            </span>
          </a>
        </li>
      ))}
    </Shelf>
  );
}
