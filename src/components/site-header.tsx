import Link from "next/link";
import { AccountLink } from "./account-link";
import { IntentLink } from "./intent-link";
import { SearchButton } from "./search-button";

const LINKS = [["/browse", "Browse"], ["/calendar", "Calendar"], ["/library", "My list"]] as const;

export function SiteHeader() {
  return (
    <header className="site-header sticky top-0 z-30">
      <div className="page flex h-18 items-center gap-1 sm:gap-2">
        <Link href="/" className="title-type mr-6 py-2 text-[1.45rem]">AniVerse</Link>
        <nav aria-label="Main" className="mr-auto hidden md:flex">
          {LINKS.map(([href, name]) => (
            <IntentLink key={href} href={href} whole={href === "/browse"} className="grid min-h-11 place-items-center rounded-full px-4 font-bold text-ink/85 hover:bg-white/12 hover:text-ink">{name}</IntentLink>
          ))}
        </nav>
        <span className="mr-auto md:hidden" />
        <SearchButton />
        <AccountLink />
      </div>
    </header>
  );
}

const ICONS = {
  "/": ["Home", "M4 11l8-7 8 7v9h-5v-6H9v6H4z"],
  "/browse": ["Browse", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"],
  "/calendar": ["Calendar", "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4"],
  "/library": ["My list", "M6 4h12v16l-6-4-6 4z"],
} as const;

/** On phones, the main places sit within reach of a thumb. */
export function TabBar() {
  return (
    <nav aria-label="Main" className="bar fixed inset-x-0 bottom-0 z-30 border-t border-white/10 pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-4">
        {Object.entries(ICONS).map(([href, [name, path]]) => (
          <li key={href}>
            <IntentLink href={href} whole={href === "/browse"} className="grid min-h-14 justify-items-center gap-0.5 pt-2 pb-1.5 text-xs font-bold text-ink/85">
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={path} /></svg>
              {name}
            </IntentLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
