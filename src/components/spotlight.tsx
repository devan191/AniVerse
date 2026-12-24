import { coverSet, lit, mediaUrl } from "@/lib/media";
import type { Anime } from "@/lib/types";
import { Score } from "./score";
import { Shelf } from "./shelf";
import { TrailerButton } from "./trailer-button";

/** Wide cards built around a title's banner art and its trailer. */
export function Spotlight({ titles }: { titles: Anime[] }) {
  return (
    <Shelf id="trailers" title="Watch the trailers" column="clamp(17rem, 31vw, 31rem)">
      {titles.map((title) => (
        <li key={title.slug} data-lit style={lit(title.color)} className="group relative aspect-[16/9] overflow-hidden rounded-2xl bg-(--deep) [content-visibility:auto] transition-shadow duration-300 hover:shadow-[0_1rem_3.5rem_-0.5rem_var(--glow)]">
          { }
          <img src={mediaUrl(title.cover![0])} srcSet={coverSet(title.cover!)} sizes="(min-width: 1000px) 1200px, 650px" alt="" width={1680} height={400} loading="lazy" fetchPriority="low" decoding="async" className="absolute inset-0 size-full object-cover transition-[scale] duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/25 to-transparent" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-5">
            <a href={`/title/${title.slug}`} className="mr-auto min-w-0 after:absolute after:inset-0">
              <span className="title-type line-clamp-2 text-xl lg:text-2xl">{title.title}</span>
              <Score value={title.score} className="mt-1.5" />
            </a>
            <TrailerButton id={title.trailer!} title={title.title} className="button button-main relative z-1 min-h-11 px-4" />
          </div>
        </li>
      ))}
    </Shelf>
  );
}
