import Link from "next/link";

const LINKS = [["/rules", "Community rules"], ["/privacy", "Privacy"], ["/credits", "Credits and licences"]] as const;

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-white/10 max-md:pb-20">
      <div className="page flex flex-wrap items-baseline justify-between gap-x-12 gap-y-4 py-10 text-soft">
        <p className="max-w-2xl">Artwork belongs to its studios and publishers. AniVerse does not host their shows; it points you to the services that do.</p>
        <nav aria-label="About" className="flex flex-wrap gap-x-7">
          {LINKS.map(([href, name]) => <Link key={href} href={href} prefetch={false} className="py-2 font-bold text-ink underline-offset-4 hover:underline">{name}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
