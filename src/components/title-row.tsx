import { day, month, typeName } from "@/lib/format";
import { lit } from "@/lib/media";
import type { Anime } from "@/lib/types";
import { Poster } from "./poster";
import { Score } from "./score";

/** A title in one low row, lit by its own artwork. For lists where many have to fit on one screen. */
export function TitleRow({ title }: { title: Anime }) {
  // "31 December" is how an unknown day is written down.
  const premiere = title.status === "UPCOMING" && title.start ? (title.start.endsWith("-12-31") ? month(title.start) : day(title.start)) : null;
  return (
    <a href={`/title/${title.slug}`} data-lit style={lit(title.color)} className="group flex h-full items-center gap-3.5 overflow-hidden rounded-xl bg-(--deep) pr-4 transition-colors duration-300 hover:bg-glow">
      <span className="block h-21 w-15 shrink-0 overflow-hidden">
        <Poster title={title} sizes="60px" className="size-full object-cover transition-[scale] duration-500 group-hover:scale-110" />
      </span>
      <span className="min-w-0 py-2">
        <span className="line-clamp-2 text-[0.95rem] leading-tight font-bold">{title.title}</span>
        <span className="mt-1 flex items-center gap-x-2.5 text-sm whitespace-nowrap text-ink/80">
          {premiere ? <span className="font-bold text-tint">{premiere}</span> : <Score value={title.score} className="text-ink" />}
          <span className="truncate">{title.genres.slice(0, 2).join(", ") || typeName(title.type)}</span>
        </span>
      </span>
    </a>
  );
}

export const ROWS = "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
