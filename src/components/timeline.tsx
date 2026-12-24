import { episodeCount, month, typeName } from "@/lib/format";
import { lit } from "@/lib/media";
import type { Anime, Related } from "@/lib/types";
import { Poster } from "./poster";
import { Shelf } from "./shelf";

const years = (a: string | null, b: string | null) =>
  a && b ? (Date.parse(b.length < 8 ? `${b.slice(0, 4)}-07-01` : b) - Date.parse(a.length < 8 ? `${a.slice(0, 4)}-07-01` : a)) / 31_557_600_000 : 0;
const wait = (gap: number) => (gap >= 1.5 ? `${Math.round(gap)} years later` : gap >= 0.9 ? "1 year later" : gap >= 0.25 ? `${Math.round(gap * 12)} months later` : "");

/**
 * Every part of a story in release order. The line between two parts is as
 * long as fans had to wait, so the gaps tell the story too.
 */
export function Timeline({ title, related }: { title: Anime; related: Related[] }) {
  const here: Related = { slug: title.slug, title: title.title, date: title.start, type: title.type, episodes: title.episodes, poster: title.poster, color: title.color };
  const parts = [...related, here].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  return (
    <Shelf id="timeline" title="Release timeline" note="In the order they came out" column="max-content">
      {parts.map((part, i) => {
        const gap = Math.max(0, years(parts[i - 1]?.date ?? null, part.date));
        const known = part.poster && { title: part.title, poster: part.poster as Anime["poster"], color: part.color };
        const current = part === here;
        const body = (
          <>
            <span className={`block font-black ${current ? "text-tint" : ""}`}>{part.date ? month(part.date) : "To be announced"}</span>
            <span className="relative my-3 block h-4">
              <span className="absolute inset-y-[7px] right-[-1rem] left-0 bg-white/25" />
              <span className={`absolute top-0 left-0 size-4 rounded-full ${current ? "bg-tint shadow-[0_0_1.2rem_var(--tint)]" : "bg-white"}`} />
            </span>
            <span className={`card-art block w-32 ${current ? "outline-3 outline-offset-3 outline-tint" : ""}`}>
              {known ? <Poster title={known} sizes="128px" /> : <span className="grid size-full place-items-center bg-white/8 p-3 text-center text-sm text-soft">Not in our catalogue</span>}
            </span>
            <span className="mt-3 line-clamp-3 w-36 text-sm leading-snug font-bold">{part.title}</span>
            <span className="mt-1 block w-36 text-sm text-soft">{part.type === "MOVIE" || !part.episodes ? typeName(part.type) : episodeCount(part.episodes)}{current && ", this page"}</span>
          </>
        );
        return (
          <li key={`${part.title}-${i}`} className="flex" aria-current={current || undefined} data-lit={known ? "" : undefined} style={known && !current ? lit(known.color) : undefined}>
            {i > 0 && gap >= 0.25 && (
              <span className="relative block shrink-0" style={{ width: `${Math.min(16, 6.5 + gap * 1.4)}rem` }}>
                <span className="block text-sm leading-6 text-soft">{wait(gap)}</span>
                <span className="absolute top-[calc(1.5rem+0.75rem+7px)] right-0 left-0 h-0.5 bg-white/25" />
              </span>
            )}
            {part.slug && !current ? <a href={`/title/${part.slug}`} className="card">{body}</a> : <span className="block">{body}</span>}
          </li>
        );
      })}
    </Shelf>
  );
}
