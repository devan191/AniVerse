import { day } from "@/lib/format";
import { sizedUrl } from "@/lib/media";
import type { Episode } from "@/lib/types";

/** One episode. Without a still of its own, it borrows the show's wide art. */
export function EpisodeCard({ episode, fallback }: { episode: Episode; fallback?: string }) {
  const image = episode.image ?? fallback;
  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-(--deep)">
        { }
        {image && <img src={sizedUrl(image, "episode")} alt="" width={640} height={360} loading="lazy" decoding="async" className={`size-full object-cover ${episode.image ? "" : "opacity-35"}`} />}
        <span className="title-type absolute bottom-2 left-3 text-3xl [text-shadow:0_0_1rem_#000]"><span className="sr-only">Episode </span>{episode.number}</span>
        {episode.minutes && <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-bold">{episode.minutes} min</span>}
      </div>
      <p className="mt-2.5 leading-snug font-bold">{episode.title && !/^Episode \d+$/.test(episode.title) ? episode.title : `Episode ${episode.number}`}</p>
      {episode.date && <p className="mt-0.5 text-sm text-soft">{day(episode.date)}</p>}
      {episode.synopsis && <p className="mt-1.5 line-clamp-3 text-sm text-soft">{episode.synopsis}</p>}
    </div>
  );
}
