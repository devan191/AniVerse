import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOut } from "@/components/account-form";
import { LinkZone } from "@/components/link-zone";
import { Star } from "@/components/score";
import { Shelf } from "@/components/shelf";
import { TitleCard } from "@/components/title-card";
import { getSessionUser, isModerator } from "@/lib/auth";
import { getTitles } from "@/lib/catalog";
import { getLibrary } from "@/lib/community";
import { countOpenReports } from "@/lib/moderation";
import type { Anime } from "@/lib/types";

export const metadata: Metadata = { title: "My list", robots: { index: false } };

const NAMES = { watching: "Watching", planned: "Plan to watch", watched: "Watched", dropped: "Dropped" } as const;

export default async function Library() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?next=/library");
  const [{ list, ratings }, reports] = await Promise.all([getLibrary(user.id), isModerator(user) ? countOpenReports() : null]);
  const known = await getTitles([...list, ...ratings].map((entry) => entry.anime));
  const scores = new Map(ratings.map((r) => [r.anime, r.score]));
  const shelves = (Object.keys(NAMES) as (keyof typeof NAMES)[])
    .map((status) => ({ status, titles: list.filter((l) => l.status === status).flatMap((l) => known.get(l.anime) ?? []) }))
    .filter(({ titles }) => titles.length);
  const card = (title: Anime) => (
    <li key={title.slug}>
      <TitleCard title={title} />
      {scores.has(title.slug) && <p className="mt-1 flex items-center gap-1 text-sm">You gave it <Star />{scores.get(title.slug)}</p>}
    </li>
  );
  const rated = ratings.flatMap((r) => known.get(r.anime) ?? []);
  return (
    <div className="pt-10">
      <h1 className="page title-type text-[clamp(2.2rem,5vw,4rem)]">{user.name}&apos;s list</h1>
      <div className="mt-10 grid grid-cols-1 gap-12">
        {shelves.map(({ status, titles }) => <Shelf key={status} id={status} title={NAMES[status]}>{titles.map(card)}</Shelf>)}
        {rated.length > 0 && <Shelf id="rated" title="Your ratings">{rated.map(card)}</Shelf>}
        {!shelves.length && !rated.length && (
          <LinkZone className="page">
            <p className="max-w-prose text-lg text-soft">Nothing here yet. Open an anime and choose “Add to my list”, or rate one you have seen.</p>
            <Link href="/browse?sort=score" className="button button-main mt-5">Find something good</Link>
          </LinkZone>
        )}
        <section aria-labelledby="account" className="page border-t border-white/12 pt-8">
          <h2 id="account" className="heading mb-1">Account</h2>
          <p className="mb-5 text-soft">Signed in as {user.email}</p>
          {reports !== null && <Link href="/moderation" prefetch={false} className="button button-main mb-5">Moderation, {reports === 1 ? "1 report" : `${reports} reports`} waiting</Link>}
          <SignOut />
        </section>
      </div>
    </div>
  );
}
