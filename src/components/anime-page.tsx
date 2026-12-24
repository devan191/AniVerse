import Link from "next/link";
import { notFound } from "next/navigation";
import { getDetails, getSimilar } from "@/lib/catalog";
import { compact, day, episodeCount, month, typeName } from "@/lib/format";
import { coverSet, lit, mediaUrl, posterSet, sizedUrl } from "@/lib/media";
import type { Anime, AnimeDetails } from "@/lib/types";
import { CommunityProvider, ListPicker, RateStars } from "./community";
import { Discussion } from "./discussion";
import { EpisodeCard } from "./episode-card";
import { Poster } from "./poster";
import { Reviews } from "./reviews";
import { ScoreBoard, ScoreLine } from "./score-board";
import { Shelf } from "./shelf";
import { Timeline } from "./timeline";
import { TitleCard } from "./title-card";
import { TrailerButton } from "./trailer-button";

const STATUS: Record<Anime["status"], string | null> = { FINISHED: "Finished", ONGOING: "Airing now", UPCOMING: "Coming soon", UNKNOWN: null };
const LANGUAGES: Record<string, string> = { en: "English", ja: "Japanese", es: "Spanish", pt: "Portuguese", fr: "French", de: "German", it: "Italian", ar: "Arabic" };
const languages = (codes: string[]) => codes.map((c) => LANGUAGES[c.slice(0, 2)]).filter(Boolean).join(", ");

export async function AnimePage({ title }: { title: Anime }) {
  const [details, similar] = await Promise.all([getDetails(title.slug), getSimilar(title.slug, 16)]);
  if (!details) notFound();
  const episodes = details.episodeList;
  const hasTimeline = details.related.length > 0;
  const rated = title.votes > 0 || details.scores.length > 0;
  const sections = [
    ["overview", "Overview", true],
    ["ratings", "Ratings", rated],
    ["timeline", "Timeline", hasTimeline],
    ["episodes", "Episodes", episodes.length > 0],
    ["cast", "Characters", details.cast.length > 0],
    ["reviews", "Reviews", true],
    ["discussion", "Discussion", true],
  ].filter(([, , show]) => show) as [string, string, boolean][];

  return (
    <CommunityProvider slug={title.slug} name={title.title}>
      <article className="relative isolate" data-lit style={lit(title.color)}>
        <div className="spill" aria-hidden />
        <Backdrop title={title} />

        <div className="page grid grid-cols-[6.5rem_1fr] items-end gap-x-5 gap-y-5 pt-6 sm:grid-cols-[9rem_1fr] md:grid-cols-[clamp(9.5rem,14vw,12.5rem)_1fr] md:grid-rows-[1fr_auto] md:gap-x-9 md:pt-[min(9svh,5rem)]">
          <div className="card md:row-span-2">
            <div className="card-art shadow-[0_1.5rem_4rem_-1rem_var(--glow)]">
              <Poster title={title} alt={`${title.title} poster`} sizes={POSTER_SIZES} priority />
            </div>
          </div>
          <div className="min-w-0 wrap-anywhere">
            <h1 className={`title-type ${title.title.length > 45 ? "text-[clamp(1.2rem,2.5vw,2.2rem)]" : "text-[clamp(1.5rem,3.7vw,3.2rem)]"}`}>{title.title}</h1>
            {title.native && title.native.toLowerCase() !== title.title.toLowerCase() && <p lang="ja" className="mt-2 font-black text-ink/85 md:text-lg">{title.native}</p>}
          </div>
          <div className="col-span-2 md:col-span-1">
            <p className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-bold">
              {STATUS[title.status] && <span className={title.status === "FINISHED" ? "" : "text-tint"}>{STATUS[title.status]}</span>}
              {title.year && <span>{title.year}</span>}
              <span>{title.type === "MOVIE" || !title.episodes ? typeName(title.type) : episodeCount(title.episodes)}</span>
              {details.age && <span className="rounded border border-ink/50 px-1.5 text-sm" title={details.ageNote ?? undefined}><span className="sr-only">Age rating </span>{details.age}</span>}
            </p>
            <ScoreLine title={title} details={details} />
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {details.watch[0] && <a href={details.watch[0].url} rel="noopener" className="button button-main">Watch on {details.watch[0].service}</a>}
              {title.trailer && <TrailerButton id={title.trailer} title={title.title} className={`button ${details.watch[0] ? "button-quiet" : "button-main"}`} />}
              <ListPicker />
            </div>
          </div>
        </div>

        <nav aria-label="On this page" className="bar sticky top-18 z-20 mt-8 overflow-x-auto border-y border-white/8 [scrollbar-width:none]">
          <ul className="page flex gap-1">
            {sections.map(([id, name]) => (
              <li key={id}><a href={`#${id}`} className="block px-4 py-3.5 font-bold whitespace-nowrap text-ink/80 first:pl-0 hover:text-ink">{name}</a></li>
            ))}
          </ul>
        </nav>

        <div className="grid grid-cols-1 gap-14 pt-8 [&_[id]]:scroll-mt-36">
          <section id="overview" aria-label="Overview" className="page grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_24rem]">
            <div>
              {details.synopsis
                ? <div className="max-w-[72ch] space-y-4 text-lg leading-relaxed">{details.synopsis.split("\n\n").map((part, i) => <p key={i}>{part}</p>)}</div>
                : <p className="text-lg text-soft">No synopsis has been written for this one yet.</p>}
              {details.synopsisSource && <p className="mt-3 text-sm text-soft">Synopsis from {details.synopsisSource}</p>}
              <ul aria-label="Genres" className="mt-6 flex flex-wrap gap-2">
                {title.genres.map((genre) => (
                  <li key={genre}><Link href={`/browse?genre=${encodeURIComponent(genre)}`} prefetch={false} className="button min-h-10 bg-(--deep) px-4 text-tint hover:bg-glow hover:text-ink">{genre}</Link></li>
                ))}
              </ul>
              <Facts title={title} details={details} />
            </div>
            <WatchPanel title={title} details={details} />
          </section>

          {rated && <Ratings title={title} details={details} />}

          {hasTimeline && <Timeline title={title} related={details.related} />}

          {episodes.length > 0 && (
            <Shelf
              id="episodes"
              title={episodes.length === 1 ? "Episode" : "Episodes"}
              note={title.next && title.next >= new Date().toISOString().slice(0, 10) ? `Next one airs ${day(title.next)}` : undefined}
              more={episodes.length > 12 ? { href: `/title/${title.slug}/episodes`, label: `All ${episodes.length}` } : undefined}
              column="clamp(15rem, 23vw, 21rem)"
              plain
            >
              {episodes.slice(0, 12).map((episode) => <li key={episode.number}><EpisodeCard episode={episode} fallback={title.cover?.[0]} /></li>)}
            </Shelf>
          )}

          {details.cast.length > 0 && (
            <Shelf id="cast" title="Characters and voices" column="clamp(8.5rem, 11vw, 11rem)" plain>
              {details.cast.map((person) => (
                <li key={person.name}>
                  { }
                  <img src={sizedUrl(person.image!, "person")} alt="" width={225} height={320} loading="lazy" decoding="async" className="aspect-[4/5] w-full rounded-xl bg-(--deep) object-cover object-top" />
                  <p className="mt-2.5 leading-tight font-bold">{person.name}</p>
                  {person.ja && <p className="mt-1 text-sm leading-snug text-soft">{person.ja}<span className="sr-only">, Japanese voice</span></p>}
                  {person.en && <p className="text-sm leading-snug text-soft">{person.en} <span className="text-ink/80">(English)</span></p>}
                </li>
              ))}
            </Shelf>
          )}

          <Reviews critics={details.critics} criticsUrl={details.criticsUrl} />
          <Discussion episodes={title.episodes ?? episodes.length} />

          <div className="offscreen">
            <Shelf id="similar" title="If you liked this">
              {similar.map((other) => <li key={other.slug}><TitleCard title={other} /></li>)}
            </Shelf>
          </div>
        </div>
      </article>
    </CommunityProvider>
  );
}

const POSTER_SIZES = "(min-width: 1430px) 200px, (min-width: 768px) 14vw, 144px";

/**
 * Wide art when there is some. Phones, and titles without any, get the poster
 * enlarged and softened: the same file as the sharp one, so it costs nothing.
 */
function Backdrop({ title }: { title: Anime }) {
  const soft = "scale-125 object-[50%_25%] opacity-80 blur-2xl";
  return (
    <div className="absolute inset-x-0 -top-18 -z-1 h-[min(56svh,25rem)] overflow-hidden [mask-image:linear-gradient(#000_40%,transparent)]" aria-hidden>
      <picture>
        {title.cover && <source media="(min-width: 768px)" srcSet={coverSet(title.cover)} sizes="180vw" width={3360} height={800} />}
        <img
          src={mediaUrl(title.poster[1])}
          srcSet={posterSet(title.poster)}
          sizes={POSTER_SIZES}
          alt=""
          width={550}
          height={780}
          fetchPriority="high"
          className={`size-full object-cover ${title.cover ? "max-md:scale-125 max-md:object-[50%_25%] max-md:opacity-80 max-md:blur-2xl" : soft}`}
        />
      </picture>
      <div className="absolute inset-0 bg-linear-to-r from-black/65 to-black/10" />
    </div>
  );
}

function Facts({ title, details }: { title: Anime; details: AnimeDetails }) {
  const season = details.season && title.year ? `${details.season[0]}${details.season.slice(1).toLowerCase()} ${title.year}` : null;
  const facts: [string, string | null][] = [
    ["Format", typeName(title.type)],
    ["Episodes", title.episodes && title.type !== "MOVIE" ? String(title.episodes) : null],
    ["Length", title.minutes ? `${title.minutes} min${title.type === "MOVIE" ? "" : " each"}` : null],
    ["Season", title.type === "MOVIE" ? null : season],
    [title.status === "UPCOMING" ? "Premieres" : title.type === "MOVIE" ? "Released" : "First aired", title.start && day(title.start)],
    ["Last aired", title.type !== "MOVIE" && details.end && details.end !== title.start ? day(details.end) : null],
    [details.studios.length > 1 ? "Studios" : "Studio", details.studios.join(", ") || null],
    ["Producers", details.producers.join(", ") || null],
    ["Original title", title.romaji !== title.title ? title.romaji : null],
    ["Also known as", details.synonyms.join(", ") || null],
  ];
  return (
    <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-white/12 pt-7 sm:grid-cols-3">
      {facts.filter(([, value]) => value).map(([name, value]) => (
        <div key={name} className={name === "Producers" || name === "Also known as" ? "col-span-2 sm:col-span-3" : ""}>
          <dt className="text-sm text-soft">{name}</dt><dd className="font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function WatchPanel({ title, details }: { title: Anime; details: AnimeDetails }) {
  return (
    <aside aria-labelledby="watch" className="self-start rounded-2xl bg-white/8 p-6">
      <h2 id="watch" className="text-xl font-black">Where to watch</h2>
      {details.watch.length ? (
        <>
          <ul className="mt-4 grid gap-2.5">
            {details.watch.map(({ service, url, cost, subs, dubs }) => (
              <li key={service}>
                <a href={url} rel="noopener" className="flex items-center gap-4 rounded-xl bg-white/8 px-4 py-3 transition-colors hover:bg-white/16">
                  <span className="mr-auto">
                    <span className="block font-bold">{service}</span>
                    {(subs.length > 0 || dubs.length > 0) && (
                      <span className="block text-sm text-soft">{[dubs.length && `${languages(dubs)} audio`, subs.length && `${languages(subs)} subtitles`].filter(Boolean).join(", ")}</span>
                    )}
                  </span>
                  <span className={`text-sm font-bold ${cost === "free" ? "text-tint" : "text-soft"}`}>{cost === "free" ? "Free" : "Subscription"}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-soft">What each service carries depends on your country.</p>
        </>
      ) : title.status === "UPCOMING" ? (
        <p className="mt-2 text-soft">It is not out yet{title.start ? `. The premiere is planned for ${title.start.endsWith("-31") ? month(title.start) : day(title.start)}` : ""}.</p>
      ) : (
        <>
          <p className="mt-2 text-soft">We do not have a direct link yet.</p>
          <a href={`https://www.crunchyroll.com/search?q=${encodeURIComponent(title.title.replace(/ (Season \d+|\(\d{4}\)).*$/g, ""))}`} rel="noopener" className="button button-quiet mt-4">Search Crunchyroll</a>
        </>
      )}
    </aside>
  );
}

function Ratings({ title, details }: { title: Anime; details: AnimeDetails }) {
  const most = Math.max(...details.voteCounts, 1);
  return (
    <section id="ratings" aria-labelledby="ratings-title" className="page">
      <h2 id="ratings-title" className="heading">Ratings</h2>
      <div className="mt-5 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_21rem]">
        <ScoreBoard title={title} details={details} />
        {title.votes > 0 && (
          <div>
            <h3 className="font-black">How Kitsu members voted</h3>
            <p className="mt-1 text-sm text-soft">
              Number {title.popularity.toLocaleString("en")} by popularity{details.scoreRank && `, number ${details.scoreRank.toLocaleString("en")} by score`}
            </p>
            <ol aria-label="How the votes are spread" className="mt-4 grid h-40 grid-cols-10 gap-1.5">
              {details.voteCounts.map((votes, i) => (
                <li key={i} className="group flex flex-col justify-end text-center" title={`${votes.toLocaleString("en")} gave it ${i + 1}`}>
                  <span className="text-[0.7rem] text-soft tabular-nums">{compact(votes)}</span>
                  <span className="mt-1 block rounded-t-md bg-tint transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(1.5, (votes / most) * 70)}%` }} />
                  <span className="pt-1 text-sm font-bold"><span className="sr-only">gave it </span>{i + 1}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <div className="self-start rounded-2xl bg-white/8 p-5 lg:col-span-2 lg:max-w-md xl:col-span-1">
          <h3 className="text-xl font-black">Your rating</h3>
          <RateStars />
        </div>
      </div>
    </section>
  );
}
