type Props = {
  site: string;
  url?: string;
  value: number | null;
  outOf?: 10 | 100;
  /** How many people voted, or why there is no score. */
  note?: string;
};

export const asWritten = (value: number, outOf: 10 | 100, site: string) =>
  site === "Rotten Tomatoes" ? `${value}%` : outOf === 100 ? String(value) : value.toFixed(1);

/** One site's score as a bar, so sites with different scales can be compared at a glance. */
export function ScoreRow({ site, url, value, outOf = 10, note }: Props) {
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid-cols-[13rem_1fr_4.5rem]">
      <span className="min-w-0 leading-tight max-sm:col-start-1 max-sm:row-start-1">
        {url ? <a href={url} rel="noopener" className="font-bold underline decoration-white/30 underline-offset-4 hover:decoration-current">{site}</a> : <span className="font-bold">{site}</span>}
        {note && <span className="mt-0.5 block text-sm text-soft">{note}</span>}
      </span>
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-white/12 max-sm:col-span-2 max-sm:row-start-2">
        {value !== null && <span className="block h-full rounded-full bg-tint" style={{ width: `${(value / outOf) * 100}%` }} />}
      </span>
      <span className="text-right text-2xl font-black tabular-nums max-sm:col-start-2 max-sm:row-start-1">
        {value === null ? <span className="text-soft"><span aria-hidden>–</span><span className="sr-only">No score</span></span> : asWritten(value, outOf, site)}
        {value !== null && site !== "Rotten Tomatoes" && <span className="text-sm font-normal text-soft"><span aria-hidden>/{outOf}</span><span className="sr-only"> out of {outOf}</span></span>}
      </span>
    </li>
  );
}
