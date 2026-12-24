import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { BrowseFilters } from "@/components/browse-filters";
import { PosterGrid } from "@/components/poster-grid";
import { browse, getGenres, getServices } from "@/lib/catalog";
import { typeName } from "@/lib/format";

export const metadata: Metadata = {
  title: "Browse anime",
  description: "Filter thousands of anime by genre, format, decade, status and streaming service.",
};

// Anything unexpected in the address is ignored instead of breaking the page.
const Filters = z.object({
  genre: z.string().max(40).optional().catch(undefined),
  type: z.enum(["TV", "MOVIE", "OVA", "ONA", "SPECIAL"]).optional().catch(undefined),
  status: z.enum(["ONGOING", "UPCOMING", "FINISHED"]).optional().catch(undefined),
  decade: z.coerce.number().int().min(1910).max(2030).optional().catch(undefined),
  service: z.string().max(40).optional().catch(undefined),
  sort: z.enum(["popular", "score", "newest"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(9999).optional().catch(undefined),
});

export default async function Browse({ searchParams }: PageProps<"/browse">) {
  const filters = Filters.parse(await searchParams);
  const [{ titles, total, page, pages }, genres, services] = await Promise.all([browse(filters), getGenres(), getServices()]);
  const link = (to: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...filters, page: to })) if (value) query.set(key, String(value));
    return `/browse?${query}`;
  };

  return (
    <div className="page pt-10">
      <h1 className="title-type text-[clamp(2.2rem,5vw,4rem)]">{filters.genre ? `${filters.genre} anime` : filters.type === "MOVIE" ? "Anime films" : "Browse anime"}</h1>
      <div className="mt-7">
        <BrowseFilters>
          <Select name="genre" label="Genre" value={filters.genre} options={genres.map(({ name }) => [name, name])} any="Any genre" />
          <Select name="type" label="Format" value={filters.type} options={["TV", "MOVIE", "OVA", "ONA", "SPECIAL"].map((t) => [t, typeName(t)])} any="Any format" />
          <Select name="status" label="Status" value={filters.status} options={[["ONGOING", "Airing now"], ["UPCOMING", "Coming soon"], ["FINISHED", "Finished"]]} any="Any status" />
          <Select name="decade" label="Decade" value={filters.decade?.toString()} options={[2020, 2010, 2000, 1990, 1980, 1970, 1960].map((d) => [String(d), `${d}s`])} any="Any decade" />
          <Select name="service" label="Watch on" value={filters.service} options={[["any", "Any service we link to"], ...services.map(({ name }) => [name, name])]} any="Anywhere" />
          <Select name="sort" label="Sort by" value={filters.sort ?? "popular"} options={[["popular", "Most popular"], ["score", "Highest score"], ["newest", "Newest"]]} />
        </BrowseFilters>
      </div>
      <p role="status" className="mt-6 mb-6 text-soft">{total === 1 ? "1 title" : `${total.toLocaleString("en")} titles`}</p>
      {titles.length ? (
        <PosterGrid titles={titles} />
      ) : (
        <p className="py-16 text-xl">
          No titles match all of these. <Link href="/browse" className="font-bold underline underline-offset-4">Clear the filters</Link>
        </p>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-14 flex items-center justify-center gap-6">
          <Step to={page > 1 ? link(page - 1) : undefined}>Previous</Step>
          <p className="tabular-nums">Page {page} of {pages}</p>
          <Step to={page < pages ? link(page + 1) : undefined}>Next</Step>
        </nav>
      )}
    </div>
  );
}

/** Keeps its space when there is nowhere to go, so the page count stays centred. */
function Step({ to, children }: { to: string | undefined; children: string }) {
  if (!to) return <span className="min-w-28" />;
  return <Link href={to} className="button button-quiet min-w-28">{children}</Link>;
}

function Select({ name, label, value, options, any }: { name: string; label: string; value: string | undefined; options: string[][]; any?: string }) {
  return (
    <label className="grid gap-1 text-sm text-soft">
      {label}
      <select key={value ?? ""} name={name} defaultValue={value ?? ""} className="field min-w-0 bg-panel py-0 text-base font-bold [&>option]:bg-panel">
        {any && <option value="">{any}</option>}
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}
