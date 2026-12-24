import { compact, month } from "@/lib/format";
import type { Anime, AnimeDetails, OutsideScore } from "@/lib/types";
import { MemberScore } from "./community";
import { Star } from "./score";
import { asWritten, ScoreRow } from "./score-row";

const VOTERS: Record<string, string> = { "Rotten Tomatoes": "critics", Metacritic: "critics" };
const note = ({ site, votes, date }: OutsideScore) =>
  [votes && `${votes.toLocaleString("en")} ${VOTERS[site] ?? "votes"}`, date && `as of ${month(date)}`].filter(Boolean).join(", ");

/** The scores people look for first, right under the title. */
export function ScoreLine({ title, details }: { title: Anime; details: AnimeDetails }) {
  const others = details.scores.filter((s) => !s.site.startsWith("Anime databases")).slice(0, 3);
  if (!title.score && !others.length) return null;
  return (
    <p className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1">
      {title.score && (
        <span className="inline-flex items-baseline gap-1.5">
          <Star className="size-5 self-center" /><span className="sr-only">Rated </span>
          <span className="text-xl font-black tabular-nums">{title.score.toFixed(1)}</span>
          <span className="text-sm text-ink/80">Kitsu, {compact(title.votes)} ratings</span>
        </span>
      )}
      {others.map((s) => (
        <span key={s.site} className="inline-flex items-baseline gap-1.5">
          <span className="text-xl font-black tabular-nums">{asWritten(s.value, s.outOf, s.site)}</span>
          <span className="text-sm text-ink/80">{s.site}{s.date && `, ${s.date.slice(0, 4)}`}</span>
        </span>
      ))}
    </p>
  );
}

export function ScoreBoard({ title, details }: { title: Anime; details: AnimeDetails }) {
  const sites = details.scores.map((s) => s.site);
  const wholeShow = title.type !== "MOVIE" && ["IMDb", "Rotten Tomatoes", "Metacritic"].some((site) => sites.includes(site));
  return (
    <div>
      <ul aria-label="Scores by site" className="divide-y divide-white/10">
        <MemberScore />
        {title.score && <ScoreRow site="Kitsu" url={`https://kitsu.app/anime/${title.id}`} value={title.score} note={`${title.votes.toLocaleString("en")} votes`} />}
        {details.scores.map((s) => <ScoreRow key={s.site} site={s.site} url={s.url} value={s.value} outOf={s.outOf} note={note(s)} />)}
      </ul>
      {wholeShow && <p className="mt-3 text-sm text-soft">IMDb, Rotten Tomatoes and Metacritic may score the whole series, not this season alone.</p>}
      {details.pages.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-soft">See its score on</span>
          {details.pages.map(({ site, url }) => <a key={site} href={url} rel="noopener" className="button button-quiet min-h-10 px-4 text-sm">{site}</a>)}
        </div>
      )}
    </div>
  );
}
