import type { ReactNode } from "react";
import { Poster } from "@/components/poster";
import { getPopular } from "@/lib/catalog";

/** A tilted wall of posters beside the form, like walking past a cinema. */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const titles = await getPopular(25);
  return (
    <div className="relative isolate -mt-18 grid min-h-dvh items-center overflow-hidden">
      <div className="absolute inset-0 -z-1 hidden [mask-image:linear-gradient(to_right,transparent_38%,#000_62%)] lg:block" aria-hidden>
        <div className="absolute -top-40 -right-24 grid w-[58rem] rotate-12 grid-cols-5 gap-4 opacity-80">
          {titles.map((title) => <Poster key={title.slug} title={title} sizes="170px" className="aspect-[5/7] w-full rounded-xl object-cover" />)}
        </div>
      </div>
      <div className="page py-28"><div className="max-w-md">{children}</div></div>
    </div>
  );
}
