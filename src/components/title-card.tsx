import { day, episodeCount, typeName } from "@/lib/format";
import { lit } from "@/lib/media";
import type { Anime } from "@/lib/types";
import { Poster } from "./poster";
import { Score } from "./score";

type Props = { title: Anime; rank?: number; sizes?: string; eager?: boolean };

/**
 * A title card. It tilts towards the pointer and glows in its artwork's own
 * colour (see card-light.tsx and globals.css), and shows more when hovered.
 * On touch screens the essentials sit below the picture instead.
 */
export function TitleCard({ title, rank, sizes = "(min-width: 1640px) 216px, (min-width: 1100px) 13.2vw, 144px", eager }: Props) {
  const upcoming = title.status === "UPCOMING" && title.start;
  return (
    <a href={`/title/${title.slug}`} className="card" data-lit style={lit(title.color)}>
      <span className="card-art block">
        <Poster title={title} sizes={sizes} priority={eager} />
        <span className="card-more block text-sm leading-snug" aria-hidden>
          <span className="line-clamp-5 text-ink">{title.blurb || "No synopsis yet."}</span>
          <span className="mt-2 block font-bold text-tint">{title.genres.slice(0, 2).join(", ")}</span>
        </span>
        {title.status === "ONGOING" && <span className="absolute top-2 left-2 rounded-md bg-tint px-1.5 py-0.5 text-xs font-bold text-black">Airing</span>}
      </span>
      <span className="mt-3 flex items-start gap-2">
        {rank && <span className="title-type text-4xl leading-none text-tint tabular-nums"><span className="sr-only">Number </span>{rank}</span>}
        <span className="min-w-0">
          <span className="line-clamp-2 leading-tight font-bold">{title.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-soft">
            {upcoming ? (
              <span>{day(title.start!)}</span>
            ) : (
              <>
                <Score value={title.score} className="text-ink" />
                <span>{title.type === "MOVIE" || !title.episodes ? typeName(title.type) : episodeCount(title.episodes)}</span>
              </>
            )}
          </span>
        </span>
      </span>
    </a>
  );
}
