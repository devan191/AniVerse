import type { Anime } from "@/lib/types";
import { LinkZone } from "./link-zone";
import { TitleCard } from "./title-card";

export function PosterGrid({ titles }: { titles: Anime[] }) {
  return (
    <LinkZone>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
        {titles.map((title, i) => <li key={title.slug}><TitleCard title={title} sizes="(min-width: 1280px) 13vw, (min-width: 1024px) 15vw, (min-width: 768px) 22vw, (min-width: 640px) 30vw, 160px" eager={i < 2} /></li>)}
      </ul>
    </LinkZone>
  );
}
