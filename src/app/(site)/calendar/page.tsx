import type { Metadata } from "next";
import { LinkZone } from "@/components/link-zone";
import { ROWS, TitleRow } from "@/components/title-row";
import { Week } from "@/components/week";
import { getOnAir, getUpcoming } from "@/lib/catalog";
import type { Anime } from "@/lib/types";

export const metadata: Metadata = { title: "Release calendar", description: "This season's anime by weekday, and every premiere on its way." };
export const revalidate = 3600;

const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const weekday = (date: Date) => (date.getUTCDay() + 6) % 7;
const at = (date: string) => new Date(`${date}T00:00:00Z`);

export default async function Calendar() {
  const now = at(new Date().toISOString().slice(0, 10));
  const today = weekday(now);
  const [onAir, upcoming] = await Promise.all([getOnAir(), getUpcoming()]);
  const days = WEEK.map((name, i) => {
    const shows = onAir.filter(({ date }) => weekday(at(date)) === i).map(({ title }) => title);
    return {
      name,
      date: new Date(now.getTime() + (i - today) * 86_400_000).getUTCDate(),
      count: shows.length,
      list: shows.length ? <Rows titles={shows} /> : <p className="py-4 text-soft">Nothing airs on {name}s at the moment.</p>,
    };
  });
  const months = new Map<string, Anime[]>();
  for (const title of upcoming) {
    const name = at(title.start!).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    months.set(name, [...(months.get(name) ?? []), title]);
  }
  return (
    <LinkZone className="page pt-8">
      <h1 className="title-type text-[clamp(2rem,4vw,3.2rem)]">Release calendar</h1>
      <p className="mt-2 mb-6 text-soft">Most weekdays are worked out from the show&apos;s premiere in Japan. Broadcasters sometimes skip a week.</p>
      <Week days={days} today={today} />
      {months.size > 0 && <h2 className="title-type mt-14 text-[clamp(1.6rem,2.8vw,2.3rem)]">On the way</h2>}
      {[...months].map(([name, titles]) => (
        <section key={name} aria-label={name} className="mt-6">
          <h3 className="mb-3 text-lg font-black">{name}</h3>
          <Rows titles={titles} />
        </section>
      ))}
    </LinkZone>
  );
}

const Rows = ({ titles }: { titles: Anime[] }) => <ul className={ROWS}>{titles.map((t) => <li key={t.slug}><TitleRow title={t} /></li>)}</ul>;
