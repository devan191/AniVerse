import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EpisodeCard } from "@/components/episode-card";
import { getDetails, getTitle } from "@/lib/catalog";
import { lit } from "@/lib/media";

const PER_PAGE = 60;

export async function generateMetadata({ params }: PageProps<"/title/[slug]/episodes">): Promise<Metadata> {
  const title = await getTitle((await params).slug);
  return title ? { title: `Every episode of ${title.title}` } : {};
}

export default async function Episodes({ params, searchParams }: PageProps<"/title/[slug]/episodes">) {
  const { slug } = await params;
  const [title, details] = await Promise.all([getTitle(slug), getDetails(slug)]);
  if (!title || !details) notFound();
  const { episodeList } = details;
  const pages = Math.max(1, Math.ceil(episodeList.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number((await searchParams).page) || 1));
  const range = (n: number) => `${episodeList[(n - 1) * PER_PAGE]!.number} to ${episodeList[Math.min(n * PER_PAGE, episodeList.length) - 1]!.number}`;
  return (
    <div className="relative isolate" data-lit style={lit(title.color)}>
      <div className="spill -top-18!" aria-hidden />
      <div className="page pt-10">
        <Link href={`/title/${slug}`} className="font-bold text-tint underline-offset-4 hover:underline">{title.title}</Link>
        <h1 className="title-type mt-2 text-[clamp(2.2rem,5vw,4rem)]">Episodes</h1>
        {pages > 1 && (
          <nav aria-label="Episode ranges" className="mt-6 flex flex-wrap gap-2">
            {Array.from({ length: pages }, (_, i) => (
              <Link key={i} href={`/title/${slug}/episodes?page=${i + 1}`} prefetch={false} aria-current={page === i + 1 ? "page" : undefined} className="button button-quiet min-h-10 px-4 text-sm tabular-nums aria-[current=page]:bg-ink aria-[current=page]:text-black">{range(i + 1)}</Link>
            ))}
          </nav>
        )}
        <ol className="mt-8 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {episodeList.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((episode) => <li key={episode.number}><EpisodeCard episode={episode} fallback={title.cover?.[0]} /></li>)}
        </ol>
        {!episodeList.length && <p className="mt-6 text-soft">No episodes are listed yet.</p>}
      </div>
    </div>
  );
}
